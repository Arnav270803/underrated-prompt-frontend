import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useAuth } from '@/auth/AuthProvider'
import { api } from '../api'
import type { FeedScope, ItemRef, SortKey, TrendWindow } from '../api/types'
import { freshestStats } from '../presence'
import { qk } from './keys'

export function useFeed(sort: SortKey, type: FeedScope, enabled = true) {
  return useInfiniteQuery({
    enabled,
    queryKey: qk.feed(sort, type),
    queryFn: ({ pageParam }) => api.getFeed({ sort, type, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => last.nextPage ?? undefined,
  })
}

export function useTrending(window: TrendWindow) {
  return useQuery({ queryKey: qk.trending(window), queryFn: () => api.getTrending(window) })
}

export function usePrompt(id: string) {
  return useQuery({ queryKey: qk.prompt(id), queryFn: () => api.getPrompt(id), enabled: Boolean(id) })
}

export function useRelated(id: string) {
  return useQuery({ queryKey: qk.related(id), queryFn: () => api.getRelated(id), enabled: Boolean(id) })
}

export function useSearchIndex(enabled = true) {
  return useQuery({ queryKey: qk.searchIndex, queryFn: () => api.getSearchIndex(), enabled, staleTime: 5 * 60_000 })
}

/** Every skill, most popular first. One file: the pages filter it themselves. */
export function useSkills(enabled = true) {
  return useQuery({ queryKey: qk.skills, queryFn: () => api.getSkills(), enabled })
}

export function useSkill(id: string) {
  return useQuery({ queryKey: qk.skill(id), queryFn: () => api.getSkill(id), enabled: Boolean(id) })
}

/** Visitors and Live: the stats file, or this browser's last heartbeat reply when that is newer (e.g. after a reload). */
export function useSiteStats() {
  return useQuery({
    queryKey: qk.siteStats,
    queryFn: async () => freshestStats(await api.getSiteStats()),
    staleTime: 60_000,
  })
}

export function useCreator(handle: string, enabled = true) {
  return useQuery({ queryKey: qk.creator(handle), queryFn: () => api.getCreator(handle), enabled: enabled && Boolean(handle) })
}

export function useMe() {
  const { session } = useAuth()
  return useQuery({
    queryKey: qk.me(session?.userId),
    queryFn: () => api.getMe(),
    enabled: Boolean(session),
    // Read on every page (the admin link); profile edits update it directly.
    staleTime: 5 * 60_000,
  })
}

/**
 * Is the signed-in user the admin? The server decides (GET /api/me checks its admin list) and checks again on
 * every admin request; this only chooses what to show. The token's groups are not trusted for it.
 */
export function useIsAdmin(): { isAdmin: boolean; checking: boolean } {
  const { session } = useAuth()
  const me = useMe()
  return { isAdmin: Boolean(session) && me.data?.isAdmin === true, checking: Boolean(session) && me.isPending }
}

/** Whether the signed-in creator posted it, as far as this browser knows: the server checks it when it matters. */
export function useIsOwn({ handle }: { handle: string }): boolean {
  const { session } = useAuth()
  const me = useMe()
  return Boolean(session) && me.data?.profile?.handle === handle
}

export function useMySubmissions() {
  const { session } = useAuth()
  return useQuery({
    queryKey: qk.mySubmissions(session?.userId),
    queryFn: () => api.getMySubmissions(),
    enabled: Boolean(session),
  })
}

export function useMySkills() {
  const { session } = useAuth()
  return useQuery({
    queryKey: qk.mySkills(session?.userId),
    queryFn: () => api.getMySkills(),
    enabled: Boolean(session),
  })
}

/** The images of something published, for the admin's editor: read anew each time it opens. */
export function useItemImages(item: ItemRef) {
  return useQuery({ queryKey: qk.itemImages(item), queryFn: () => api.getItemImages(item), staleTime: 0, gcTime: 0, refetchOnWindowFocus: false })
}

export function useAdminQueue(enabled: boolean) {
  return useQuery({ queryKey: qk.queue, queryFn: () => api.getQueue(), enabled })
}

export function useAdminReports(enabled: boolean) {
  return useQuery({ queryKey: qk.reports, queryFn: () => api.getReports(), enabled })
}

export function useVisitorSources(enabled: boolean) {
  return useQuery({ queryKey: qk.visitorSources, queryFn: () => api.getVisitorSources(), enabled })
}

export function useAdminAvatars(enabled: boolean) {
  return useQuery({ queryKey: qk.avatars, queryFn: () => api.getAvatars(), enabled })
}

/** What the admin picked or credited, or (with a query) whatever matches it. The last list stays up while the next one loads. */
export function useCuration(query: string) {
  return useQuery({ queryKey: qk.curation(query), queryFn: () => api.getCuration(query), placeholderData: keepPreviousData })
}
