/** Where a visitor first came from, kept once, and one ping a day: src/lib/source.ts. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { cleanSource, visitorSourcesResponse } from '../src/contract/sources.ts'
import {
  detectSource,
  firstTouchSource,
  istDay,
  pingDone,
  pingDue,
  referrerSource,
  refParam,
  type SourceStore,
} from '../src/lib/source.ts'

class Memory implements SourceStore {
  data = new Map<string, string>()
  writes = 0
  broken = false
  read = (key: string) => {
    if (this.broken) throw new DOMException('insecure', 'SecurityError')
    return this.data.get(key) ?? null
  }
  write = (key: string, value: string) => {
    if (this.broken) throw new DOMException('full', 'QuotaExceededError')
    this.writes++
    this.data.set(key, value)
  }
}

const page = (search = '', referrer = '', host = 'www.uprompt.in') => ({ search, referrer, host })

describe('?ref=', () => {
  it('is cleaned: lowercase, a-z 0-9 _ -, at most 32 characters', () => {
    assert.equal(refParam('?ref=taaft'), 'taaft')
    assert.equal(refParam('?x=1&ref=BetaList'), 'betalist')
    assert.equal(refParam('?ref=a%20b%3Cscript%3E'), 'abscript')
    assert.equal(refParam(`?ref=${'z'.repeat(80)}`), 'z'.repeat(32))
    assert.equal(refParam('?ref='), null)
    assert.equal(refParam('?ref=%21%21'), null)
    assert.equal(refParam(''), null)
  })
})

describe('the referrer', () => {
  it('is the site it came from, without www', () => {
    assert.equal(referrerSource('https://www.producthunt.com/posts/x'), 'producthunt-com')
    assert.equal(referrerSource('https://news.ycombinator.com/item?id=1'), 'news-ycombinator-com')
    assert.equal(referrerSource('https://t.co/abc'), 't-co')
  })
  it('is nothing for this site itself, or nothing at all', () => {
    assert.equal(referrerSource('https://www.uprompt.in/p/abc'), null)
    assert.equal(referrerSource('https://uprompt.in/'), null)
    assert.equal(referrerSource('https://d2k4n6a0stxdeo.cloudfront.net/'), null)
    assert.equal(referrerSource('http://localhost:5173/', 'localhost'), null)
    assert.equal(referrerSource(''), null)
    assert.equal(referrerSource('not a url'), null)
  })
})

describe('detecting the source of a page', () => {
  it('?ref= first, then the referrer, then direct', () => {
    assert.equal(detectSource(page('?ref=taaft', 'https://google.com/')), 'taaft')
    assert.equal(detectSource(page('', 'https://www.google.com/')), 'google-com')
    assert.equal(detectSource(page('', 'https://www.uprompt.in/')), 'direct')
    assert.equal(detectSource(page()), 'direct')
    assert.equal(detectSource(page('?ref=%21', 'https://x.com/')), 'x-com')
  })
})

describe('first touch', () => {
  it('is kept at the first visit, and not replaced by later ones', () => {
    const store = new Memory()
    assert.equal(firstTouchSource(store, page('?ref=betalist')), 'betalist')
    assert.equal(firstTouchSource(store, page('?ref=taaft')), 'betalist')
    assert.equal(firstTouchSource(store, page('', 'https://x.com/')), 'betalist')
    assert.equal(store.writes, 1)
  })
  it('keeps "direct" too: a later referral does not make it another source', () => {
    const store = new Memory()
    assert.equal(firstTouchSource(store, page()), 'direct')
    assert.equal(firstTouchSource(store, page('?ref=taaft')), 'direct')
  })
  it('ignores a damaged value', () => {
    const store = new Memory()
    store.data.set('up:src', '!!!')
    assert.equal(firstTouchSource(store, page('?ref=x')), 'x')
    assert.equal(store.data.get('up:src'), 'x')
  })
  it('works without storage: this page’s own source, nothing thrown', () => {
    const store = new Memory()
    store.broken = true
    assert.equal(firstTouchSource(store, page('?ref=taaft')), 'taaft')
  })
})

describe('one ping a day (IST)', () => {
  const at = (iso: string) => Date.parse(iso)

  it('is due until the server has taken today’s, then not again until the IST day changes', () => {
    const store = new Memory()
    const morning = at('2026-11-14T03:00:00Z') // 08:30 IST
    assert.equal(pingDue(store, morning), true)
    pingDone(store, morning)
    assert.equal(pingDue(store, morning + 3_600_000), false)
    assert.equal(pingDue(store, at('2026-11-14T18:29:00Z')), false) // 23:59 IST
    assert.equal(pingDue(store, at('2026-11-14T18:30:00Z')), true) // 00:00 IST, the next day
  })

  it('days are IST, not UTC', () => {
    assert.equal(istDay(at('2026-11-14T18:29:59Z')), '2026-11-14')
    assert.equal(istDay(at('2026-11-14T18:30:00Z')), '2026-11-15')
    assert.equal(istDay(at('2026-11-14T00:00:00Z')), '2026-11-14')
  })

  it('stays due where nothing can be stored (and does not throw)', () => {
    const store = new Memory()
    store.broken = true
    pingDone(store, Date.now())
    assert.equal(pingDue(store, Date.now()), true)
  })
})

describe('the contract', () => {
  it('cleans the same way as the server', () => {
    assert.equal(cleanSource('Product Hunt!'), 'producthunt')
    assert.equal(cleanSource('!!'), null)
  })
  it('parses the admin report', () => {
    const report = {
      today: '2026-11-14',
      tracked: 3,
      bySource: [{ source: 'taaft', allTime: 2, last7d: 2, new7d: 1 }],
      returning: { allTime: 1, last7d: 1 },
      daily: [{ day: '2026-11-14', newVisitors: 1, returning: 1 }],
    }
    assert.deepEqual(visitorSourcesResponse.parse(report), report)
    assert.equal(visitorSourcesResponse.safeParse({ ...report, today: 'x' }).success, false)
  })
})