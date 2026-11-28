/**
 * Impressions and "used" in this browser: what the cards and pages report to, and what the heartbeat and the closing
 * page send from (src/lib/presence.ts). Anonymous, like the visitor ID; no request of its own.
 */
import { EventLog, type Events } from './event-log'
import { readJSON, removeKey, writeJSON } from './storage'

const KEY = 'up:events'
/** Cards seen at about the same moment are stored together. */
const SAVE_AFTER_MS = 400

/** Automated browsers aren't visitors, and what they see isn't seen. */
const automated = navigator.webdriver === true

// Where localStorage is blocked or full, each tab keeps its own.
let memory: unknown = null
let blocked = false
const log = new EventLog({
  read: () => (blocked ? memory : readJSON<unknown>(KEY, null)),
  write: (value) => {
    memory = value
    blocked = !writeJSON(KEY, value)
  },
})

/** Prompt pages opened before this version's events existed, if they were never sent (they're uses). */
const OLD_KEY = 'up:views'
const unsent = readJSON<unknown>(OLD_KEY, null)
if (unsent !== null) {
  if (Array.isArray(unsent)) log.add('used', unsent.filter((id): id is string => typeof id === 'string'))
  removeKey(OLD_KEY)
}

let onFull: (() => void) | null = null
let fullAt = Number.POSITIVE_INFINITY

/** Calls `listener` whenever `size` or more events are waiting after something was added. Returns how to stop. */
export function whenFull(size: number, listener: () => void): () => void {
  fullAt = size
  onFull = listener
  return () => {
    if (onFull === listener) onFull = null
  }
}

function added() {
  if (onFull && log.waiting >= fullAt) onFull()
}

/* ---------------------------------------------------------------- what happened */

let justSeen: string[] = []
let saving: number | undefined

function saveSeen() {
  window.clearTimeout(saving)
  saving = undefined
  if (!justSeen.length) return
  const ids = justSeen
  justSeen = []
  if (log.add('seen', ids)) added()
}

/** A card was really seen (src/lib/impressions.ts). */
export function recordSeen(id: string): void {
  if (automated) return
  justSeen.push(id)
  saving ??= window.setTimeout(saveSeen, SAVE_AFTER_MS)
}

/** An item was used: its page was opened, it was copied, or it was opened in an AI tool. Any of them, once a day. */
export function recordUsed(id: string): void {
  if (automated) return
  // A prerendered page counts once it is actually shown.
  if ((document as Document & { prerendering?: boolean }).prerendering) {
    document.addEventListener('prerenderingchange', () => recordUsed(id), { once: true })
    return
  }
  if (log.add('used', [id])) added()
}

/* ---------------------------------------------------------------- what to send */

/** How many events are waiting to be sent. */
export function eventsWaiting(): number {
  saveSeen()
  return log.waiting
}

/** The next events to send. They wait until `eventsSent`, so a request that fails loses nothing. */
export function nextEvents(max: number): Events {
  saveSeen()
  return log.next(max)
}

export const eventsSent = (events: Events): void => log.done(events)

/** For a page on its way out, which won't hear back: they no longer wait, unless they're put back. */
export function takeEvents(max: number): Events {
  const events = nextEvents(max)
  log.done(events)
  return events
}

export const putBackEvents = (events: Events): void => log.putBack(events)
