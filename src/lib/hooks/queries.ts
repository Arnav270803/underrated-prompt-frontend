import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useAuth } from '@/auth/AuthProvider'
import { api } from '../api'
import type { SortKey, TrendWindow, TypeFilter } from '../api/types'
import { freshestStats } from '../presence'
import { qk } from './keys'

export function useFeed(sort: SortKey, type: TypeFilter, enabled = true) {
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

/** Visitors and Live: the stats file, or this browser's last heartbeat reply when that is newer (e.g. after a reload). */
export function useSiteStats() {
  return useQuery({
    queryKey: qk.siteStats,
    queryFn: async () => freshestStats(await api.getSiteStats()),
    staleTime: 60_000,
  })
}

export function useCreator(handle: string) {
  return useQuery({ queryKey: qk.creator(handle), queryFn: () => api.getCreator(handle), enabled: Boolean(handle) })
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

export function useMySubmissions() {
  const { session } = useAuth()
  return useQuery({
    queryKey: qk.mySubmissions(session?.userId),
    queryFn: () => api.getMySubmissions(),
    enabled: Boolean(session),
  })
}

export function useAdminQueue(enabled: boolean) {
  return useQuery({ queryKey: qk.queue, queryFn: () => api.getQueue(), enabled })
}

export function useAdminReports(enabled: boolean) {
  return useQuery({ queryKey: qk.reports, queryFn: () => api.getReports(), enabled })
}

export function useAdminAvatars(enabled: boolean) {
  return useQuery({ queryKey: qk.avatars, queryFn: () => api.getAvatars(), enabled })
}
