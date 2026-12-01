import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useAuth } from '@/auth/AuthProvider'
import { ERROR_CODES } from '@/contract/errors'
import { api } from '../api'
import {
  ApiError,
  type AvatarImage,
  type CurationChange,
  type CurationItem,
  type DraftImage,
  type ItemKind,
  type ItemRef,
  type MeResult,
  type ProfileInput,
  type Prompt,
  type PromptDraft,
  type PromptImage,
  type PromptStats,
  type SkillDetail,
  type SkillDraft,
} from '../api/types'
import { curated } from '../credit'
import { markDeleted } from '../deleted'
import { recordUsed } from '../metrics'
import { ensurePresence } from '../presence'
import { getVisitorId } from '../visitor'
import { dropFromLists } from './drop'
import { qk, PUBLIC_DATA_KEYS } from './keys'
import { copiedIds, forgetLocally, likedIds } from './local'

function setPromptStats(queryClient: QueryClient, id: string, update: (stats: PromptStats) => PromptStats) {
  queryClient.setQueryData<Prompt>(qk.prompt(id), (prev) => (prev ? { ...prev, stats: update(prev.stats) } : prev))
}

function refreshPublicData(queryClient: QueryClient) {
  return Promise.all(PUBLIC_DATA_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey })))
}

/** When to read the public lists again after an approval or removal (see below). */
const AFTER_PUBLISH_MS = [40_000, 80_000, 140_000]

/**
 * An approval or removal reaches the public files on the publisher's next run (it runs every minute), and the CDN
 * takes up to about 30 s more to hand out the new lists. Reading them only straight away would show (and keep)
 * the lists from before the change: a new prompt missing from All. So they're read now and again a few times
 * after, and whatever is on screen, All included, catches up by itself.
 */
function refreshPublicDataAfterPublish(queryClient: QueryClient, alsoThen?: readonly unknown[]) {
  for (const delay of AFTER_PUBLISH_MS) {
    setTimeout(() => {
      void refreshPublicData(queryClient)
      if (alsoThen) void queryClient.invalidateQueries({ queryKey: alsoThen })
    }, delay)
  }
  return refreshPublicData(queryClient)
}

/**
 * An anonymous action (like, copy, report): the server only accepts it from a browser it has registered, so
 * register first if this browser never has, and once more if the server has forgotten it (a data reset).
 */
async function asVisitor<T>(queryClient: QueryClient, action: () => Promise<T>): Promise<T> {
  await ensurePresence(queryClient)
  try {
    return await action()
  } catch (error) {
    if (!(error instanceof ApiError && error.code === ERROR_CODES.unknownVisitor)) throw error
    await ensurePresence(queryClient, { again: true })
    return action()
  }
}

/** Like / unlike, one per browser. Updates the count right away and corrects it from the server reply. */
export function useToggleLike() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ prompt, like }: { prompt: Prompt; like: boolean }) =>
      asVisitor(queryClient, () => (like ? api.like(prompt.id, getVisitorId()) : api.unlike(prompt.id, getVisitorId()))),
    onMutate: ({ prompt, like }) => {
      if (like) likedIds.add(prompt)
      else likedIds.remove(prompt)
      setPromptStats(queryClient, prompt.id, (s) => ({ ...s, likes: Math.max(0, s.likes + (like ? 1 : -1)) }))
    },
    onSuccess: (stats, { prompt }) => setPromptStats(queryClient, prompt.id, () => stats),
    onError: (_error, { prompt, like }) => {
      if (like) likedIds.remove(prompt)
      else likedIds.add(prompt)
      setPromptStats(queryClient, prompt.id, (s) => ({ ...s, likes: Math.max(0, s.likes + (like ? -1 : 1)) }))
    },
  })
}

/** Copies count once per browser per prompt. Each is a use as well, which counts again another day. */
export function useRecordCopy() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (prompt: Prompt) => {
      recordUsed(prompt.id)
      if (copiedIds.has(prompt.id)) return null
      copiedIds.add(prompt)
      return asVisitor(queryClient, () => api.recordCopy(prompt.id, getVisitorId()))
    },
    onSuccess: (stats, prompt) => {
      if (stats) setPromptStats(queryClient, prompt.id, () => stats)
    },
  })
}

export function useReport() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { promptId: string; reason: string; note: string }) =>
      asVisitor(queryClient, () => api.report({ ...input, visitorId: getVisitorId() })),
  })
}

export function useSaveProfile(mode: 'create' | 'update') {
  const queryClient = useQueryClient()
  const { session } = useAuth()
  return useMutation({
    mutationFn: (input: ProfileInput) => (mode === 'create' ? api.createProfile(input) : api.updateProfile(input)),
    onSuccess: async (profile) => {
      // Keeps isAdmin and banned: only the profile changed.
      queryClient.setQueryData<MeResult>(qk.me(session?.userId), (prev) => ({ ...prev, profile }))
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.mySubmissions(session?.userId) }),
        refreshPublicData(queryClient),
      ])
    },
  })
}

/** Your picture: a new one, or (null) none. You see it at once; everyone else once the publisher has run. */
export function useSetAvatar() {
  const queryClient = useQueryClient()
  const { session } = useAuth()
  return useMutation({
    mutationFn: (image: AvatarImage | null) => (image ? api.setAvatar(image) : api.removeAvatar()),
    onSuccess: (profile) => {
      queryClient.setQueryData<MeResult>(qk.me(session?.userId), (prev) => ({ ...prev, profile }))
      // (Nothing to wait for: the public files follow on their own.)
      void queryClient.invalidateQueries({ queryKey: qk.avatars })
      void refreshPublicDataAfterPublish(queryClient)
    },
  })
}

/** Admin: takes a creator's picture down. (It may be the admin's own.) */
export function useTakeDownAvatar() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (handle: string) => api.takeDownAvatar(handle),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.avatars }),
        queryClient.invalidateQueries({ queryKey: ['me'] }),
        refreshPublicDataAfterPublish(queryClient),
      ]),
  })
}

export function useSubmitPrompt(editingId?: string) {
  const queryClient = useQueryClient()
  const { session } = useAuth()
  return useMutation({
    mutationFn: (draft: PromptDraft) => (editingId ? api.updateSubmission(editingId, draft) : api.submitPrompt(draft)),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.mySubmissions(session?.userId) }),
        queryClient.invalidateQueries({ queryKey: qk.queue }),
      ]),
  })
}

export function useSubmitSkill(editingId?: string) {
  const queryClient = useQueryClient()
  const { session } = useAuth()
  return useMutation({
    mutationFn: (draft: SkillDraft) => (editingId ? api.updateSkillSubmission(editingId, draft) : api.submitSkill(draft)),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.mySkills(session?.userId) }),
        queryClient.invalidateQueries({ queryKey: qk.queue }),
      ]),
  })
}

/** Its page is left first; then what was read for it goes. */
const LEAVE_PAGE_MS = 1_500

/**
 * Deletes a prompt or a skill for good: one's own, or (an admin) anybody's. From here on it is in no list in this browser,
 * whatever the public files still say: those follow within a minute or two (src/lib/deleted.ts).
 */
export function useDeleteItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (item: ItemRef) => {
      try {
        await api.deleteItem(item)
      } catch (error) {
        // It isn't there any more (another tab, another admin): that is what was wanted.
        if (!(error instanceof ApiError && error.status === 404)) throw error
      }
    },
    // (Nothing to wait for: whoever asked goes on at once.)
    onSuccess: (_result, { kind, id }) => {
      markDeleted(id)
      forgetLocally(id)
      dropFromLists(queryClient, id)
      setTimeout(() => {
        for (const queryKey of [kind === 'prompt' ? qk.prompt(id) : qk.skill(id), qk.related(id)]) queryClient.removeQueries({ queryKey })
      }, LEAVE_PAGE_MS)
      // (The server's own lists have it no more: read again, so that nothing else in them is out of date.)
      for (const queryKey of [kind === 'prompt' ? ['my-submissions'] : ['my-skills'], qk.queue, qk.reports]) {
        void queryClient.invalidateQueries({ queryKey })
      }
      void refreshPublicDataAfterPublish(queryClient)
    },
  })
}

/** Approve, or reject with an optional reason (the creator sees it when there is one). */
export function useModerate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ kind, id, action, reason }: ItemRef & { action: 'approve' | 'reject'; reason?: string }) =>
      action === 'approve' ? api.approve({ kind, id }) : api.reject({ kind, id }, reason?.trim() ?? ''),
    onSuccess: (_result, { kind, action }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.queue }),
        queryClient.invalidateQueries({ queryKey: kind === 'prompt' ? ['my-submissions'] : ['my-skills'] }),
        // What was rejected was never public: nothing on the site changes.
        action === 'approve' ? refreshPublicDataAfterPublish(queryClient) : undefined,
      ]),
  })
}

/** Admin: take a published prompt down. Its open reports are closed with it. */
export function useRemovePrompt() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api.remove(id, reason),
    onSuccess: (_result, { id }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.reports }),
        queryClient.invalidateQueries({ queryKey: ['admin-choice'] }),
        queryClient.removeQueries({ queryKey: qk.prompt(id) }),
        refreshPublicDataAfterPublish(queryClient),
      ]),
  })
}

/**
 * Admin: makes a published prompt or skill an Admin choice (or not any more), or changes its credit. Its own page shows
 * it at once; the lists, and everyone else, once the publisher has run.
 */
export function useCurate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ kind, id, change }: { kind: ItemKind; id: string; change: CurationChange }) => api.curate({ kind, id }, change),
    onSuccess: (_result, { kind, id, change }) => {
      if (kind === 'prompt') queryClient.setQueryData<Prompt>(qk.prompt(id), (prev) => prev && curated(prev, change))
      else queryClient.setQueryData<SkillDetail>(qk.skill(id), (prev) => prev && curated(prev, change))
      queryClient.setQueriesData<CurationItem[]>({ queryKey: ['admin-choice'] }, (list) =>
        list?.map((item) => {
          if (item.kind !== kind || item.id !== id) return item
          const { adminChoice = false, credit = null } = curated({ adminChoice: item.adminChoice, credit: item.credit ?? undefined }, change)
          return { ...item, adminChoice, credit }
        }),
      )
      void refreshPublicDataAfterPublish(queryClient, kind === 'prompt' ? qk.prompt(id) : qk.skill(id))
    },
  })
}

/**
 * Admin: the images of something published. Its own page shows them at once (new ones through private links, until
 * they're out); the lists, and everyone else, once the publisher has run.
 */
export function useSetItemImages() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ kind, id, images, before }: ItemRef & { images: DraftImage[]; before: string[] }) => api.setItemImages({ kind, id }, images, before),
    onSuccess: (now: PromptImage[], { kind, id }) => {
      if (kind === 'prompt') queryClient.setQueryData<Prompt>(qk.prompt(id), (prev) => prev && { ...prev, images: now })
      else queryClient.setQueryData<SkillDetail>(qk.skill(id), (prev) => prev && { ...prev, images: now.length ? now : undefined })
      queryClient.setQueriesData<CurationItem[]>({ queryKey: ['admin-choice'] }, (list) =>
        list?.map((item) => (item.kind === kind && item.id === id ? { ...item, images: now } : item)),
      )
      void refreshPublicDataAfterPublish(queryClient, kind === 'prompt' ? qk.prompt(id) : qk.skill(id))
    },
  })
}

/** Admin: take a skill down. */
export function useRemoveSkill() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api.removeSkill(id, reason),
    onSuccess: (_result, { id }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-choice'] }),
        queryClient.removeQueries({ queryKey: qk.skill(id) }),
        refreshPublicDataAfterPublish(queryClient),
      ]),
  })
}

export function useResolveReport() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'dismiss' | 'actioned' }) => api.resolveReport(id, action),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.reports }),
  })
}

/** Admin: a banned creator can't submit or upload; their published prompts stay until removed. */
export function useSetBan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ handle, banned, reason }: { handle: string; banned: boolean; reason?: string }) =>
      api.setBan(handle, banned, reason),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.queue }),
        queryClient.invalidateQueries({ queryKey: qk.reports }),
        queryClient.invalidateQueries({ queryKey: qk.avatars }),
      ]),
  })
}
