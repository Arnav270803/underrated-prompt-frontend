/** The browser's visitor ID, and how it survives: src/lib/visitor-id.ts. */
import assert from 'node:assert/strict'
import { beforeEach, describe, it } from 'node:test'
import { z } from 'zod'
import { VISITOR_COOKIE } from '../src/contract/visitor.ts'
import { cookieFor, type Identity, type IdStore, newVisitorId, readCookie, VisitorIdentity } from '../src/lib/visitor-id.ts'

/** The server's rule (visitorIdSchema in src/contract/schemas.ts). */
const visitorIdSchema = z.uuid()

/** What a browser keeps between pages, and how it can fail to. */
class Place implements IdStore {
  value: string | null = null
  /** works; blocked: every access throws; readOnly: writing throws (full); forgetful: takes everything, keeps nothing. */
  mode: 'works' | 'blocked' | 'readOnly' | 'forgetful' = 'works'
  writes = 0

  read = (): string | null => {
    if (this.mode === 'blocked') throw new DOMException('The operation is insecure.', 'SecurityError')
    return this.value
  }

  write = (id: string): void => {
    if (this.mode === 'blocked') throw new DOMException('The operation is insecure.', 'SecurityError')
    if (this.mode === 'readOnly') throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    this.writes++
    if (this.mode === 'works') this.value = id
  }
}

let local: Place
let cookie: Place
/** One load of a page: what it keeps in memory is gone with it. */
const page = () => new VisitorIdentity([local, cookie])
/** What the server does with every heartbeat reply. */
const heartbeatReply = (id: string) => {
  if (cookie.mode === 'works') cookie.value = id
}
/** A page that is opened and sends its heartbeat. */
const visit = (): Identity => {
  const who = page().get()
  if (!who.temporary) heartbeatReply(who.id)
  return who
}

beforeEach(() => {
  local = new Place()
  cookie = new Place()
})

describe('a normal browser', () => {
  it('gets a random ID on its first visit: one the server accepts', () => {
    const { id, temporary } = visit()
    assert.equal(temporary, false)
    assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    assert.equal(visitorIdSchema.safeParse(id).success, true)
  })

  it('has the same one ever after: on the same page, after a refresh, in another tab, reopened ten times', () => {
    const first = page()
    const { id } = first.get()
    assert.deepEqual(first.get(), { id, temporary: false })
    for (let i = 0; i < 10; i++) assert.deepEqual(visit(), { id, temporary: false })
    assert.deepEqual(first.get(), { id, temporary: false })
  })

  it('leaves the cookie to the server (one a script sets would be deleted sooner)', () => {
    visit()
    for (let i = 0; i < 5; i++) visit()
    assert.equal(cookie.writes, 0)
    assert.equal(cookie.value, local.value)
    assert.equal(local.writes, 1)
  })

  it('is another browser than the next one', () => {
    const { id } = visit()
    local = new Place()
    cookie = new Place()
    assert.notEqual(visit().id, id)
  })

  it('agrees on one ID when several tabs are opened at once', () => {
    const tabs = [page(), page(), page()]
    for (const tab of tabs) tab.get()
    const ids = new Set(tabs.map((tab) => tab.get().id))
    assert.equal(ids.size, 1)
  })
})

describe('what a browser may lose', () => {
  it('localStorage, wiped between visits (Safari after a week away, storage cleaners): the cookie brings the ID back', () => {
    const { id } = visit()
    for (let i = 0; i < 3; i++) {
      local.value = null
      assert.deepEqual(visit(), { id, temporary: false })
      assert.equal(local.value, id) // and it's where it belongs again
    }
    assert.equal(cookie.writes, 0)
  })

  it('the cookie: localStorage still has it, and the next heartbeat brings the cookie back', () => {
    const { id } = visit()
    cookie.value = null
    assert.deepEqual(visit(), { id, temporary: false })
    assert.equal(cookie.value, id)
  })

  it('both (site data cleared, a private window closed): a new browser, which keeps its new ID', () => {
    const { id } = visit()
    local.value = null
    cookie.value = null
    const next = visit()
    assert.notEqual(next.id, id)
    assert.equal(next.temporary, false)
    for (let i = 0; i < 3; i++) assert.deepEqual(visit(), next)
  })

  it('a value that got damaged counts as lost', () => {
    const { id } = visit()
    for (const damaged of ['', 'null', '"', `"${id}"`, id.slice(1), `${id} `, '[object Object]']) {
      local.value = damaged
      assert.deepEqual(visit(), { id, temporary: false }, damaged)
      assert.equal(local.value, id)
    }
    local.value = 'x'
    cookie.value = 'y'
    const fresh = visit()
    assert.equal(visitorIdSchema.safeParse(fresh.id).success, true)
    assert.notEqual(fresh.id, id)
    assert.deepEqual(visit(), fresh)
  })

  it('two different IDs: the one in localStorage is the browser’s', () => {
    const mine = newVisitorId()
    local.value = mine
    cookie.value = newVisitorId()
    assert.deepEqual(visit(), { id: mine, temporary: false })
    assert.equal(cookie.value, mine)
  })
})

describe('a browser that refuses something', () => {
  for (const mode of ['blocked', 'forgetful'] as const) {
    it(`localStorage ${mode} (some in-app browsers): the cookie keeps the ID`, () => {
      local.mode = mode
      const { id, temporary } = visit()
      assert.equal(temporary, false)
      assert.equal(cookie.value, id)
      for (let i = 0; i < 10; i++) assert.deepEqual(visit(), { id, temporary: false })
      assert.equal(cookie.writes, 1) // the server's takes over from there
    })
  }

  it('localStorage full: the cookie keeps the ID; with an ID already there, nothing has to be written', () => {
    local.mode = 'readOnly'
    const { id } = visit()
    assert.equal(cookie.value, id)
    for (let i = 0; i < 3; i++) assert.deepEqual(visit(), { id, temporary: false })

    local.value = id
    cookie.value = null
    assert.deepEqual(page().get(), { id, temporary: false })
    assert.equal(cookie.writes, 1)
  })

  it('cookies refused: localStorage keeps the ID', () => {
    cookie.mode = 'forgetful'
    const { id } = visit()
    for (let i = 0; i < 10; i++) assert.deepEqual(visit(), { id, temporary: false })
    cookie.mode = 'blocked'
    assert.deepEqual(visit(), { id, temporary: false })
  })

  for (const [localMode, cookieMode] of [
    ['blocked', 'forgetful'], // Chrome with all site data blocked
    ['blocked', 'blocked'],
    ['readOnly', 'forgetful'],
    ['forgetful', 'forgetful'],
  ] as const) {
    it(`both (localStorage ${localMode}, cookies ${cookieMode}): an ID for this page only, marked temporary`, () => {
      local.mode = localMode
      cookie.mode = cookieMode
      const open = page()
      const first = open.get()
      assert.equal(first.temporary, true)
      assert.equal(visitorIdSchema.safeParse(first.id).success, true)
      // All of a page's requests come from one browser.
      for (let i = 0; i < 5; i++) assert.deepEqual(open.get(), first)
      // The next page can't know. It says that it can't.
      const second = visit()
      assert.equal(second.temporary, true)
      assert.notEqual(second.id, first.id)
    })
  }

  it('and stops refusing: from the next page on it keeps an ID', () => {
    local.mode = 'blocked'
    cookie.mode = 'forgetful'
    const open = page()
    const passing = open.get()
    local.mode = 'works'
    cookie.mode = 'works'
    assert.deepEqual(open.get(), passing) // not in the middle of a page
    const { id, temporary } = visit()
    assert.equal(temporary, false)
    assert.deepEqual(visit(), { id, temporary: false })
  })
})

describe('the ID itself', () => {
  it('is random, also where crypto.randomUUID is missing (Safari before 15.4)', () => {
    const randomUUID = crypto.randomUUID
    try {
      Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true })
      const ids = Array.from({ length: 500 }, newVisitorId)
      assert.equal(new Set(ids).size, 500)
      for (const id of ids) {
        assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
        assert.equal(visitorIdSchema.safeParse(id).success, true)
      }
    } finally {
      Object.defineProperty(crypto, 'randomUUID', { value: randomUUID, configurable: true, writable: true })
    }
    assert.notEqual(newVisitorId(), newVisitorId())
  })
})

describe('the cookie', () => {
  const id = '3f1d7c5e-8a2b-4c6d-9e0f-1a2b3c4d5e6f'

  it('is found among others, and nothing else is taken for it', () => {
    const { name } = VISITOR_COOKIE
    assert.equal(readCookie(`${name}=${id}`, name), id)
    assert.equal(readCookie(`theme=dark; ${name}=${id}; other=1`, name), id)
    assert.equal(readCookie(`theme=dark;${name}=${id}`, name), id)
    for (const none of ['', 'theme=dark', `x${name}=${id}`, `${name}x=${id}`, name, `=${id}`, `theme=${name}=${id}`]) {
      assert.equal(readCookie(none, name), null, none)
    }
  })

  it('belongs to this site, for 400 days, and to https where the site is', () => {
    const options = { maxAgeSeconds: VISITOR_COOKIE.maxAgeSeconds, secure: true }
    assert.equal(
      cookieFor(VISITOR_COOKIE.name, id, options),
      `up_vid=${id}; Path=/; Max-Age=34560000; SameSite=Lax; Secure`,
    )
    assert.equal(
      cookieFor(VISITOR_COOKIE.name, id, { ...options, secure: false }),
      `up_vid=${id}; Path=/; Max-Age=34560000; SameSite=Lax`,
    )
  })
})
