/**
 * What this browser saw and used: what has already counted today, and what is still waiting to be sent (§4.7 of
 * docs/ARCHITECTURE.md in the backend repo). Each item counts once a day per kind; the server checks that again.
 *
 * Items are just IDs, so anything published counts the same way. Pure apart from the storage it is given: tested by
 * test/event-log.test.ts (`npm test`).
 */
import { PROMPT_ID_PATTERN } from '../contract/text.ts'

export type EventKind = 'seen' | 'used'
export type Events = Record<EventKind, string[]>

/** IDs are 10 characters each, so lists of them are stored end to end ("k7Qp2xRm4TB3nW8vLq1Z"): 10 bytes an item. */
export interface StoredLog {
  /** The UTC day `seen` and `used` are for: what already counted then. */
  day: string
  seen: string
  used: string
  /** Waiting to be sent, whatever the day. */
  toSend: Record<EventKind, string>
}

/** The same place for every tab: each change reads it afresh, so tabs add to one another's. */
export interface LogStorage {
  read: () => unknown
  write: (log: StoredLog) => void
}

const ID_LENGTH = 10
/** Beyond this the oldest are forgotten: they could be sent once more, and the server wouldn't count them again. */
const MAX_COUNTED = 1000
/** Beyond this (a long time offline) the oldest are dropped. */
const MAX_WAITING = 300

/** "2026-11-29" */
const utcToday = () => new Date().toISOString().slice(0, 10)

/** The IDs in a stored list. A damaged list is an empty one. */
function split(list: unknown): string[] {
  if (typeof list !== 'string' || list.length % ID_LENGTH !== 0) return []
  const ids: string[] = []
  for (let i = 0; i < list.length; i += ID_LENGTH) ids.push(list.slice(i, i + ID_LENGTH))
  return ids.every((id) => PROMPT_ID_PATTERN.test(id)) ? ids : []
}

const join = (ids: Iterable<string>, max: number) => [...new Set(ids)].slice(-max).join('')

export class EventLog {
  readonly #storage: LogStorage
  readonly #today: () => string

  constructor(storage: LogStorage, today: () => string = utcToday) {
    this.#storage = storage
    this.#today = today
  }

  /** What is stored, whatever state it is in. On a new day nothing has counted yet; what waits stays. */
  #read(): { day: string; counted: Events; waiting: Events } {
    const stored = this.#storage.read() as Partial<StoredLog> | null
    const day = this.#today()
    const current = stored?.day === day
    return {
      day,
      counted: { seen: split(current ? stored.seen : ''), used: split(current ? stored.used : '') },
      waiting: { seen: split(stored?.toSend?.seen ?? ''), used: split(stored?.toSend?.used ?? '') },
    }
  }

  #write({ day, counted, waiting }: { day: string; counted: Events; waiting: Events }) {
    this.#storage.write({
      day,
      seen: join(counted.seen, MAX_COUNTED),
      used: join(counted.used, MAX_COUNTED),
      toSend: { seen: join(waiting.seen, MAX_WAITING), used: join(waiting.used, MAX_WAITING) },
    })
  }

  /** Notes what was seen or used. Items noted already today are left out; returns how many were new. */
  add(kind: EventKind, ids: readonly string[]): number {
    const log = this.#read()
    const counted = new Set(log.counted[kind])
    const fresh = [...new Set(ids)].filter((id) => PROMPT_ID_PATTERN.test(id) && !counted.has(id))
    if (!fresh.length) return 0
    log.counted[kind].push(...fresh)
    log.waiting[kind].push(...fresh)
    this.#write(log)
    return fresh.length
  }

  /** How many are waiting to be sent. */
  get waiting(): number {
    const { seen, used } = this.#read().waiting
    return seen.length + used.length
  }

  /** The next ones to send, oldest first, at most `max` together. Uses go first: there are fewer, and they say more. */
  next(max: number): Events {
    const { seen, used } = this.#read().waiting
    const first = used.slice(0, max)
    return { used: first, seen: seen.slice(0, max - first.length) }
  }

  /** These were sent (or refused for good): they no longer wait. */
  done(events: Events): void {
    if (!events.seen.length && !events.used.length) return
    const log = this.#read()
    for (const kind of ['seen', 'used'] as const) {
      const sent = new Set(events[kind])
      log.waiting[kind] = log.waiting[kind].filter((id) => !sent.has(id))
    }
    this.#write(log)
  }

  /** These couldn't be sent after all: they wait again, first in line. */
  putBack(events: Events): void {
    if (!events.seen.length && !events.used.length) return
    const log = this.#read()
    for (const kind of ['seen', 'used'] as const) log.waiting[kind] = [...events[kind], ...log.waiting[kind]]
    this.#write(log)
  }
}
