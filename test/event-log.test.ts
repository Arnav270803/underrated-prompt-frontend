/** What this browser saw and used: src/lib/event-log.ts. */
import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { CONTENT_LIMITS } from '../src/contract/limits.ts'
import { EventLog, type StoredLog } from '../src/lib/event-log.ts'

const A = 'AAAAAAAAAA'
const B = 'BBBBBBBBBB'
const C = 'CCCCCCCCCC'
const id = (i: number) => `P${String(i).padStart(9, '0')}`
const many = (count: number, from = 0) => Array.from({ length: count }, (_, i) => id(from + i))

/** localStorage, as one shared value that really goes through JSON. */
let stored: string | null
let day: string
const tab = () =>
  new EventLog(
    {
      read: () => (stored === null ? null : JSON.parse(stored)),
      write: (log: StoredLog) => {
        stored = JSON.stringify(log)
      },
    },
    () => day,
  )

beforeEach(() => {
  stored = null
  day = '2026-11-29'
})

describe('counting once a day', () => {
  it('notes each item once per kind per day', () => {
    const log = tab()
    assert.equal(log.add('seen', [A, A, B]), 2)
    assert.equal(log.add('seen', [B, A]), 0)
    assert.equal(log.add('used', [A]), 1) // seeing it and using it are two things
    assert.equal(log.add('used', [A]), 0) // opened, then copied: one use
    assert.equal(log.waiting, 3)
    assert.deepEqual(log.next(50), { seen: [A, B], used: [A] })
  })

  it('still knows after it was sent, after a reload and in another tab', () => {
    const log = tab()
    log.add('seen', [A])
    log.done(log.next(50))
    assert.equal(log.waiting, 0)
    assert.equal(log.add('seen', [A]), 0)
    assert.equal(tab().add('seen', [A, B]), 1)
    assert.deepEqual(log.next(50), { seen: [B], used: [] })
  })

  it('counts again the next day, and what was still waiting stays', () => {
    const log = tab()
    log.add('seen', [A, B])
    log.done({ seen: [A], used: [] })
    day = '2026-11-30'
    assert.equal(log.add('seen', [A]), 1)
    // B, from yesterday, was never sent. Seen again today it's still one to send.
    assert.equal(log.add('seen', [B]), 1)
    assert.deepEqual(log.next(50), { seen: [B, A], used: [] })
    // Yesterday's list is gone: only today's is kept.
    assert.equal((JSON.parse(stored!) as StoredLog).seen, A + B)
  })
})

describe('batches', () => {
  it('hold at most so many together, uses first, oldest first', () => {
    const log = tab()
    log.add('seen', many(60))
    log.add('used', [A, B])
    const first = log.next(CONTENT_LIMITS.eventsPerBatch)
    assert.deepEqual(first.used, [A, B])
    assert.deepEqual(first.seen, many(48))
    log.done(first)
    assert.deepEqual(log.next(50), { seen: many(12, 48), used: [] })
    assert.deepEqual(log.next(1), { seen: [id(48)], used: [] })
    assert.deepEqual(log.next(0), { seen: [], used: [] })
  })

  it('wait until they are sent: a failed request loses nothing', () => {
    const log = tab()
    log.add('seen', [A])
    assert.deepEqual(log.next(50), { seen: [A], used: [] })
    assert.deepEqual(log.next(50), { seen: [A], used: [] })
    log.add('seen', [B]) // meanwhile
    log.done({ seen: [A], used: [] })
    assert.deepEqual(log.next(50), { seen: [B], used: [] })
  })

  it('can be put back, first in line and never twice', () => {
    const log = tab()
    log.add('seen', [A, B])
    log.add('used', [C])
    const taken = log.next(50)
    log.done(taken)
    log.add('seen', [C])
    log.putBack(taken)
    assert.deepEqual(log.next(50), { seen: [A, B, C], used: [C] })
    log.putBack(taken)
    assert.equal(log.waiting, 4)
  })

  it('from two tabs go out once each', () => {
    const one = tab()
    const two = tab()
    one.add('seen', [A])
    two.add('seen', [B])
    one.add('used', [B])
    const events = two.next(50)
    assert.deepEqual(events, { seen: [A, B], used: [B] })
    two.done(events)
    assert.equal(one.waiting, 0)
  })
})

describe('what is stored', () => {
  it('is small: ten characters an item', () => {
    const log = tab()
    log.add('seen', many(200))
    log.done({ seen: many(200), used: [] })
    assert.ok(stored!.length < 200 * 10 + 100, `${stored!.length} characters`)
  })

  it('stays small, however much is seen and however long nothing can be sent', () => {
    const log = tab()
    for (let i = 0; i < 100; i++) log.add('seen', many(50, i * 50))
    assert.ok(stored!.length < 14_000, `${stored!.length} characters`)
    assert.equal(log.waiting, 300)
    assert.deepEqual(log.next(1).seen, [id(4700)]) // the latest are kept
  })

  it('writes nothing when nothing is new', () => {
    const log = tab()
    log.add('seen', [A])
    const before = stored
    stored = `${stored} ` // (valid JSON, but any write would lose the space)
    log.add('seen', [A])
    log.add('used', [])
    log.done({ seen: [], used: [] })
    log.putBack({ seen: [], used: [] })
    assert.equal(stored, `${before} `)
  })

  it('may be damaged, or from another version: then it starts over', () => {
    const damaged: unknown[] = [
      'nonsense', 42, [], { day: '2026-11-29', seen: 'short', used: 7, toSend: null },
      { day: '2026-11-29', seen: 'has spaces', used: '<script>()', toSend: { seen: ['AAAAAAAAAA'], used: 'no!no!no!!' } },
      { day: 5 }, null,
    ]
    for (const value of damaged) {
      stored = JSON.stringify(value)
      const log = tab()
      assert.equal(log.waiting, 0, stored)
      assert.equal(log.add('seen', [A]), 1, stored)
      assert.deepEqual(log.next(50), { seen: [A], used: [] }, stored)
    }
  })

  it('only takes well-formed IDs: one the server refuses would fail every request', () => {
    const log = tab()
    assert.equal(log.add('seen', ['', 'preview', 'not-an-id!', `${A}B`, B]), 1)
    assert.deepEqual(log.next(50), { seen: [B], used: [] })
  })
})

describe('the day', () => {
  it('is the UTC one', () => {
    const log = new EventLog({
      read: () => (stored === null ? null : JSON.parse(stored)),
      write: (value) => {
        stored = JSON.stringify(value)
      },
    })
    log.add('seen', [A])
    assert.equal((JSON.parse(stored!) as StoredLog).day, new Date().toISOString().slice(0, 10))
  })
})
