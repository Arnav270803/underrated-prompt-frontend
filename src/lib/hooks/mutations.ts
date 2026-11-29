import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useAuth } from '@/auth/AuthProvider'
import { ERROR_CODES } from '@/contract/errors'
import { api } from '../api'
import { ApiError, type AvatarImage, type MeResult, type ProfileInput, type Prompt, type PromptDraft, type PromptStats } from '../api/types'
import { recordUsed } from '../metrics'
import { ensurePresence } from '../presence'
import { getVisitorId } from '../visitor'
import { qk, PUBLIC_DATA_KEYS } from './keys'
import { copiedIds, likedIds } from './local'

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
function refreshPublicDataAfterPublish(queryClient: QueryClient) {
  for (const delay of AFTER_PUBLISH_MS) setTimeout(() => void refreshPublicData(queryClient), delay)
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

export function useDeleteSubmission() {
  const queryClient = useQueryClient()
  const { session } = useAuth()
  return useMutation({
    mutationFn: (id: string) => api.deleteSubmission(id),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.mySubmissions(session?.userId) }),
        queryClient.invalidateQueries({ queryKey: qk.queue }),
        refreshPublicDataAfterPublish(queryClient),
      ]),
  })
}

/** Approve, or reject with an optional reason (the creator sees it when there is one). */
export function useModerate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: 'approve' | 'reject'; reason?: string }) =>
      action === 'approve' ? api.approve(id) : api.reject(id, reason?.trim() ?? ''),
    onSuccess: (_result, { action }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.queue }),
        queryClient.invalidateQueries({ queryKey: ['my-submissions'] }),
        // A rejected prompt was never public: nothing on the site changes.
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
        queryClient.removeQueries({ queryKey: qk.prompt(id) }),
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
