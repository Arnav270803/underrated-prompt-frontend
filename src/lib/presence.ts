import { type QueryClient, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { CONTENT_LIMITS } from '@/contract/limits'
import { ApiError, api, type SiteStats } from './api'
import { qk } from './hooks/keys'
import { eventsSent, eventsWaiting, nextEvents, putBackEvents, takeEvents, whenFull } from './metrics'
import { readJSON, writeJSON } from './storage'
import { firstTouchSource, pingDone, pingDue, type SourceStore } from './source'
import { getVisitorId, visitorIdentity } from './visitor'

/**
 * Visitors / Live counters, and how impressions and uses reach the server (docs/ARCHITECTURE.md §4.6 and §4.7 in the
 * backend repo).
 *
 * Each browser is one visitor, counted once: the first time the server hears from it. To keep that cheap, a browser
 * sends at most one heartbeat per interval, however many tabs it has open and however often it reloads:
 *  - The last heartbeat (when it went out, the pace the server asked for, the counters it returned) is shared by
 *    every tab through localStorage. A reload, another tab or a click sends nothing until the interval is up, and
 *    then only one tab sends it (Web Locks, where the browser has them).
 *  - The first heartbeat goes out once a tab has been visible for ~3 s (skips bounces and prerendering).
 *  - Hidden tabs send nothing, except what was still waiting when they were hidden (below).
 *  - Impressions and uses (src/lib/metrics.ts) ride along, at most a batch at a time. They wait in localStorage, so a
 *    reload or a closed tab doesn't lose them. A full batch sends the heartbeat early. A page that is hidden or
 *    closes sends what is waiting as a beacon, which isn't a heartbeat: it doesn't make the browser live.
 *
 * A browser that keeps nothing (src/lib/visitor.ts) has a new ID on every page, and says so: the server shows it as
 * live and counts nothing else of it. Its pages can't share a heartbeat, so each has its own, and takes itself off Live
 * when it goes away (a reload is then not one more person).
 */
const FIRST_BEAT_DELAY = 3_000
const DEFAULT_INTERVAL = 60
const MIN_INTERVAL = 20
const MAX_INTERVAL = 600
/** Impressions and uses in one request (the server refuses more). */
const BATCH = CONTENT_LIMITS.eventsPerBatch
/** With a full batch waiting the next heartbeat goes out early, but not this soon after the last one. */
const EARLY_GAP = 5_000
/** Beacons a page sends at most when it's hidden or closes. One is nearly always enough: full batches are sent early. */
const MAX_BEACONS = 4

const BEAT_KEY = 'up:beat'
const LOCK_NAME = 'up:heartbeat'

/* ---------------------------------------------------------------- where this browser came from */

const sourceStore: SourceStore = {
  read: (key) => window.localStorage.getItem(key),
  write: (key, value) => window.localStorage.setItem(key, value),
}
const thisPage = () => ({ search: window.location.search, referrer: document.referrer, host: window.location.hostname })

// Read when the app loads, before any navigation can drop ?ref= from the address: first-touch (src/lib/source.ts).
// (Not where there is no page, as when tests load the app's modules in Node.)
try {
  if (typeof document !== 'undefined' && navigator.webdriver !== true) firstTouchSource(sourceStore, thisPage())
} catch {
  /* blocked storage: the first heartbeat of the day says it from this page */
}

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
/** When this tab's last heartbeat failed (ms): nothing is due for an interval after that. */
let failedAt: number | null = null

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

const clampInterval = (seconds: number) => Math.min(MAX_INTERVAL, Math.max(MIN_INTERVAL, seconds))

const intervalMs = () => (readBeat()?.next ?? DEFAULT_INTERVAL) * 1000

const leftOf = (interval: number, age: number) => (age >= 0 && age < interval ? interval - age : 0)

/** Milliseconds until the next heartbeat is due, going by the last one any tab sent (0: due now). */
function msUntilDue(now = Date.now()): number {
  const retry = failedAt === null ? 0 : leftOf(intervalMs(), now - failedAt)
  if (retry) return retry
  const last = readBeat()
  if (!last) return 0
  return leftOf(eventsWaiting() >= BATCH ? EARLY_GAP : last.next * 1000, now - last.at)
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

/** Sends a heartbeat now, with the next batch of events, and shares the reply with every tab. */
export function sendHeartbeat(queryClient: QueryClient): Promise<void> {
  if (inFlight) return inFlight
  const { id: visitorId, temporary } = visitorIdentity()
  const events = nextEvents(BATCH)
  // The first heartbeat of each IST day also says where this browser first came from: one ping a day (src/lib/source.ts).
  const sentAt = Date.now()
  const source = !temporary && pingDue(sourceStore, sentAt) ? firstTouchSource(sourceStore, thisPage()) : undefined
  inFlight = api
    .heartbeat({ visitorId, temporary, source, ...events })
    .then((stats) => {
      failedAt = null
      if (source !== undefined) pingDone(sourceStore, sentAt)
      eventsSent(events)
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
      failedAt = Date.now()
      // The events wait for the next heartbeat, unless the server refused them (they'd fail every one).
      if (error instanceof ApiError && error.status === 400) eventsSent(events)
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

/**
 * The page was hidden (another tab or app; on a phone often the last thing a page hears) or is going away: send what
 * is waiting now. Not before this browser's first heartbeat, though: a bounce isn't a visit, so it waits for the next
 * one. Nobody hears back, so the events count as sent, unless the browser wouldn't take them.
 */
function reportBeforeLeaving({ type }: Event) {
  const last = readBeat()
  if (!last) return
  if (visitorIdentity().temporary) {
    // Nothing to report (see above), but a page that goes away takes its ID along.
    if (type === 'pagehide') void api.leave({ visitorId: last.vid, temporary: true, seen: [], used: [] }).catch(() => false)
    return
  }
  for (let sent = 0; sent < MAX_BEACONS; sent++) {
    const events = takeEvents(BATCH)
    if (!events.seen.length && !events.used.length) return
    api
      .leave({ visitorId: last.vid, temporary: false, ...events })
      .catch(() => false)
      .then((ok) => {
        if (!ok) putBackEvents(events)
      })
  }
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
      // A first visit gets its ID now rather than with the heartbeat: by then it is safely stored, and tabs that were
      // opened together agree on one.
      getVisitorId()
      const wait = msUntilDue()
      // Due now (a first visit, or back after a while): wait until the tab has been visible for a few seconds.
      schedule(wait > 0 ? wait : FIRST_BEAT_DELAY)
    }
    const onVisibility = (event: Event) => {
      if (document.visibilityState === 'visible') start()
      else {
        stop()
        reportBeforeLeaving(event)
      }
    }
    // A full batch is waiting: bring the next heartbeat forward. (The first one ever keeps its own time.)
    const stopWatching = whenFull(BATCH, () => {
      if (readBeat() && document.visibilityState === 'visible' && !inFlight) schedule(msUntilDue())
    })
    // Another tab's heartbeat: show its counters here too.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== BEAT_KEY) return
      const last = readBeat()
      const current = queryClient.getQueryData<SiteStats>(qk.siteStats)
      if (last && (!current || last.statsAt > Date.parse(current.generatedAt))) {
        queryClient.setQueryData(qk.siteStats, statsOf(last))
      }
    }

    if (document.visibilityState === 'visible') start()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', reportBeforeLeaving)
    window.addEventListener('storage', onStorage)
    return () => {
      stop()
      stopWatching()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', reportBeforeLeaving)
      window.removeEventListener('storage', onStorage)
    }
  }, [queryClient])
}
