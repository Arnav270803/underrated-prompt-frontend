import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { CONTENT_LIMITS } from '@/contract/limits'
import { PROMPT_ID_PATTERN } from '@/contract/text'
import { ApiError, api, type SiteStats } from './api'
import { qk } from './hooks/keys'
import { readJSON, writeJSON } from './storage'
import { getVisitorId } from './visitor'

/**
 * Visitors / Live counters (docs/ARCHITECTURE.md §4.6 in the backend repo).
 *
 * Each browser is one visitor, counted the first time the server hears from it. To keep that cheap, a browser
 * sends at most one heartbeat per interval, however many tabs it has open and however often it reloads:
 *  - The last heartbeat (when it went out, the pace the server asked for, the counters it returned) is shared by
 *    every tab through localStorage. A reload, another tab or a click sends nothing until the interval is up, and
 *    then only one tab sends it (Web Locks, where the browser has them).
 *  - The first heartbeat goes out once a tab has been visible for ~3 s (skips bounces and prerendering).
 *  - Hidden tabs send nothing.
 *  - Prompt pages viewed since the last heartbeat ride along. They wait in localStorage, so a reload or a closed
 *    tab doesn't lose them; leaving the site sends them, unless a heartbeat went out moments ago.
 */
const FIRST_BEAT_DELAY = 3_000
const DEFAULT_INTERVAL = 60
const MIN_INTERVAL = 20
const MAX_INTERVAL = 600
/** The server ignores a browser's heartbeats closer together than this (backend RATE_LIMITS.heartbeatMinSeconds). */
const SERVER_MIN_GAP = 20_000
const MAX_QUEUED_VIEWS = 100

const BEAT_KEY = 'up:beat'
const VIEWS_KEY = 'up:views'
const LOCK_NAME = 'up:heartbeat'

/** The last heartbeat, shared by every tab. */
interface Beat {
  /** The visitor ID it was for. Another ID (site data cleared) starts afresh. */
  vid: string
  /** When it went out (ms). The next one is due `next` seconds later. */
  at: number
  /** Seconds the server asked to wait before the next one. */
  next: number
  /** The counters in the last reply, and when that reply came (ms). */
  visitors: number
  live: number
  statsAt: number
}

/* ---------------------------------------------------------------- shared state */

// Used when localStorage is unavailable (blocked site data): each tab then keeps its own.
let memoryBeat: Beat | null = null
let memoryViews: string[] = []

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0

function readBeat(): Beat | null {
  const beat = readJSON<Partial<Beat> | null>(BEAT_KEY, null) ?? memoryBeat
  if (!beat || beat.vid !== getVisitorId()) return null
  const { at, next, visitors, live, statsAt } = beat
  return [at, next, visitors, live, statsAt].every(isCount) ? (beat as Beat) : null
}

function saveBeat(beat: Beat) {
  memoryBeat = beat
  writeJSON(BEAT_KEY, beat)
}

function readViews(): string[] {
  const stored = readJSON<unknown>(VIEWS_KEY, null)
  const views: unknown[] = Array.isArray(stored) ? stored : memoryViews
  // Well-formed IDs only: one the server refuses would fail every heartbeat.
  return views.filter((id): id is string => typeof id === 'string' && PROMPT_ID_PATTERN.test(id))
}

function saveViews(views: string[]) {
  memoryViews = views
  writeJSON(VIEWS_KEY, views)
}

function forgetViews(sent: string[]) {
  if (!sent.length) return
  const done = new Set(sent)
  saveViews(readViews().filter((id) => !done.has(id)))
}

const clampInterval = (seconds: number) => Math.min(MAX_INTERVAL, Math.max(MIN_INTERVAL, seconds))

const intervalMs = () => (readBeat()?.next ?? DEFAULT_INTERVAL) * 1000

/** Milliseconds until the next heartbeat is due, going by the last one any tab sent (0: due now). */
function msUntilDue(now = Date.now()): number {
  const last = readBeat()
  if (!last) return 0
  const age = now - last.at
  const interval = last.next * 1000
  return age >= 0 && age < interval ? interval - age : 0
}

function statsOf(beat: Beat): SiteStats {
  return { visitors: beat.visitors, live: beat.live, next: beat.next, generatedAt: new Date(beat.statsAt).toISOString() }
}

/** The counters to show: these (from the CDN file), or the last heartbeat reply's, in any tab, if that is newer. */
export function freshestStats(stats: SiteStats): SiteStats {
  const last = readBeat()
  return last && last.statsAt > Date.parse(stats.generatedAt) ? statsOf(last) : stats
}

/**
 * Runs `fn` in one tab at a time. Returns null without running it while another tab is in it. Without Web Locks
 * (older browsers, or a refused lock) it just runs: two tabs may then both send, and the server ignores the second.
 */
async function oneTabAtATime<T>(fn: () => Promise<T>): Promise<T | null> {
  if (!('locks' in navigator)) return fn()
  let ran = false
  let result: T | null = null
  try {
    await navigator.locks.request(LOCK_NAME, { ifAvailable: true }, async (lock) => {
      if (!lock) return
      ran = true
      result = await fn()
    })
  } catch {
    if (!ran) return fn()
  }
  return result
}

/* ---------------------------------------------------------------- sending */

let inFlight: Promise<void> | null = null

/** Sends a heartbeat now, with the queued views, and shares the reply with every tab. */
export function sendHeartbeat(queryClient: QueryClient): Promise<void> {
  if (inFlight) return inFlight
  const visitorId = getVisitorId()
  const viewed = readViews().slice(0, CONTENT_LIMITS.viewedPerHeartbeat)
  inFlight = api
    .heartbeat({ visitorId, viewedPromptIds: viewed })
    .then((stats) => {
      forgetViews(viewed)
      const now = Date.now()
      const beat: Beat = {
        vid: visitorId,
        at: now,
        next: clampInterval(stats.next ?? DEFAULT_INTERVAL),
        visitors: stats.visitors,
        live: stats.live,
        statsAt: now,
      }
      saveBeat(beat)
      queryClient.setQueryData(qk.siteStats, statsOf(beat))
    })
    .catch((error: unknown) => {
      // The views stay queued for the next heartbeat, unless the server refused them (they'd fail every one).
      if (error instanceof ApiError && error.status === 400) forgetViews(viewed)
    })
    .finally(() => {
      inFlight = null
    })
  return inFlight
}

/**
 * Likes, copies and reports are only accepted from browsers the server has registered, so this sends the first
 * heartbeat now if this browser hasn't had one. `again`: the server has forgotten this browser, register it again.
 */
export function ensurePresence(queryClient: QueryClient, options: { again?: boolean } = {}): Promise<void> {
  return readBeat() && !options.again ? Promise.resolve() : sendHeartbeat(queryClient)
}

/** Queues a prompt view for the next heartbeat. A prerendered page counts once it is actually shown. */
export function recordView(promptId: string): void {
  if ((document as Document & { prerendering?: boolean }).prerendering) {
    document.addEventListener('prerenderingchange', () => recordView(promptId), { once: true })
    return
  }
  const views = readViews()
  if (!views.includes(promptId)) saveViews([...views, promptId].slice(-MAX_QUEUED_VIEWS))
}

/**
 * The page is going away (closed, reloaded, left): send the queued views now, unless a heartbeat went out less
 * than SERVER_MIN_GAP ago (they wait for the next one, in another tab or on the next visit) or this browser
 * hasn't had its first heartbeat yet (a bounce isn't a visit). The reply may never be read, so the heartbeat
 * counts as sent straight away.
 */
function flushOnExit() {
  const views = readViews()
  const last = readBeat()
  if (!views.length || !last || Date.now() - last.at < SERVER_MIN_GAP) return
  const viewed = views.slice(0, CONTENT_LIMITS.viewedPerHeartbeat)
  forgetViews(viewed)
  saveBeat({ ...last, at: Date.now() })
  api.heartbeat({ visitorId: last.vid, viewedPromptIds: viewed, keepalive: true }).catch(() => undefined)
}

/* ---------------------------------------------------------------- the hook */

export function usePresence(): void {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (navigator.webdriver) return // automated browsers aren't visitors
    let timer: number | undefined

    const stop = () => window.clearTimeout(timer)
    const schedule = (ms: number) => {
      stop()
      timer = window.setTimeout(tick, ms)
    }
    // Due: send it, from one tab. Not due (another tab, or the page before a reload, sent one): wait the rest.
    const tick = async () => {
      const sent = await oneTabAtATime(async () => {
        if (msUntilDue() > 0) return false
        await sendHeartbeat(queryClient)
        return true
      })
      if (document.visibilityState !== 'visible') return
      // Another tab holds the lock: it is sending one right now, so look again after a full interval.
      schedule(sent === null ? intervalMs() : msUntilDue() || intervalMs())
    }
    const start = () => {
      const wait = msUntilDue()
      // Due now (a first visit, or back after a while): wait until the tab has been visible for a few seconds.
      schedule(wait > 0 ? wait : FIRST_BEAT_DELAY)
    }
    const onVisibility = () => (document.visibilityState === 'visible' ? start() : stop())
    // Another tab's heartbeat: show its counters here too.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== BEAT_KEY) return
      const last = readBeat()
      const current = queryClient.getQueryData<SiteStats>(qk.siteStats)
      if (last && (!current || last.statsAt > Date.parse(current.generatedAt))) {
        queryClient.setQueryData(qk.siteStats, statsOf(last))
      }
    }

    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', flushOnExit)
    window.addEventListener('storage', onStorage)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', flushOnExit)
      window.removeEventListener('storage', onStorage)
    }
  }, [queryClient])
}
