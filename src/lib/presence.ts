import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { api } from './api'
import { qk } from './hooks/keys'
import { getVisitorId } from './visitor'

/**
 * Visitors / Live counters (docs/ARCHITECTURE.md §4.6 in the backend repo).
 *  - The first heartbeat goes out once the tab has been visible for ~3 s (skips bounces and prerendering).
 *  - Then one after the number of seconds the server asks for (60, longer when many people are online),
 *    while the tab stays visible; hidden tabs send nothing.
 *  - Prompt pages viewed since the last beat ride along, so views cost no extra requests.
 */
const FIRST_BEAT_DELAY = 3_000
const DEFAULT_INTERVAL = 60
const MIN_INTERVAL = 20
const MAX_INTERVAL = 600

let lastBeatAt = 0
let nextIntervalSeconds = DEFAULT_INTERVAL
let inFlight: Promise<void> | null = null
const pendingViews = new Set<string>()

export function sendHeartbeat(queryClient: QueryClient): Promise<void> {
  if (inFlight) return inFlight
  const viewed = [...pendingViews].slice(0, 20)
  for (const id of viewed) pendingViews.delete(id)
  inFlight = api
    .heartbeat({ visitorId: getVisitorId(), viewedPromptIds: viewed })
    .then((stats) => {
      lastBeatAt = Date.now()
      if (stats.next) nextIntervalSeconds = Math.min(MAX_INTERVAL, Math.max(MIN_INTERVAL, stats.next))
      queryClient.setQueryData(qk.siteStats, stats)
    })
    .catch(() => {
      for (const id of viewed) pendingViews.add(id) // try again on the next beat
    })
    .finally(() => {
      inFlight = null
    })
  return inFlight
}

/** Likes are only accepted from browsers the server has already seen, so register first if needed. */
export function ensurePresence(queryClient: QueryClient): Promise<void> {
  return lastBeatAt ? Promise.resolve() : sendHeartbeat(queryClient)
}

export function recordView(promptId: string): void {
  pendingViews.add(promptId)
}

export function usePresence(): void {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (navigator.webdriver) return // automated browsers aren't visitors
    let timer: number | undefined

    const stop = () => window.clearTimeout(timer)
    const schedule = (ms: number) => {
      stop()
      timer = window.setTimeout(async () => {
        await sendHeartbeat(queryClient)
        schedule(nextIntervalSeconds * 1000)
      }, ms)
    }
    const start = () => {
      if (lastBeatAt === 0) schedule(FIRST_BEAT_DELAY)
      else schedule(Math.max(0, lastBeatAt + nextIntervalSeconds * 1000 - Date.now()))
    }
    const onVisibility = () => (document.visibilityState === 'visible' ? start() : stop())
    // Leaving the page: flush any views that haven't been sent yet.
    const onPageHide = () => {
      if (pendingViews.size) void sendHeartbeat(queryClient)
    }

    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [queryClient])
}
