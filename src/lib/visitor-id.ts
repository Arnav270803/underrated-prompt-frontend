/**
 * How a browser gets its anonymous visitor ID, and keeps it (src/lib/visitor.ts says where). Pure apart from the places
 * it is given: tested by test/visitor-id.test.ts (`npm test`).
 */

/** What the server accepts as a visitor ID (an RFC 9562 UUID, like zod's z.uuid()). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/** A place that may keep the ID. Both can throw (blocked, broken, full), and `write` can quietly do nothing. */
export interface IdStore {
  read: () => string | null
  write: (id: string) => void
}

export interface Identity {
  id: string
  /** No place keeps it: it ends with this page, and the next page gets another. Such a browser is never counted. */
  temporary: boolean
}

/** A random version-4 UUID, also where crypto.randomUUID is missing (Safari before 15.4). */
export function newVisitorId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/** A damaged value counts as none: the server would refuse every request that names it. */
function readId(store: IdStore): string | null {
  try {
    const id = store.read()
    return id && UUID.test(id) ? id : null
  } catch {
    return null
  }
}

/** Writes the ID, and reads it again: some browsers take it without a word and don't keep it. */
function keep(store: IdStore, id: string): boolean {
  try {
    store.write(id)
    return store.read() === id
  } catch {
    return false
  }
}

export class VisitorIdentity {
  readonly #stores: readonly IdStore[]
  readonly #create: () => string
  /** This page's ID, if the browser keeps none: all of its requests come from one browser. */
  #passing: string | null = null

  /** `stores`: where to keep the ID, the first choice first. */
  constructor(stores: readonly IdStore[], create: () => string = newVisitorId) {
    this.#stores = stores
    this.#create = create
  }

  /** This browser's ID. Read afresh each time: another tab may have created it, or the visitor cleared it. */
  get(): Identity {
    if (this.#passing) return { id: this.#passing, temporary: true }
    for (const [i, store] of this.#stores.entries()) {
      const id = readId(store)
      if (!id) continue
      // The places before it lost it: put it back, so that it doesn't hang on this one alone.
      for (const earlier of this.#stores.slice(0, i)) keep(earlier, id)
      return { id, temporary: false }
    }
    // A first visit. One place that keeps it will do.
    const id = this.#create()
    if (this.#stores.some((store) => keep(store, id))) return { id, temporary: false }
    this.#passing = id
    return { id, temporary: true }
  }
}

/* ---------------------------------------------------------------- cookies */

/** The value of a cookie in `document.cookie`. */
export function readCookie(cookies: string, name: string): string | null {
  for (const part of cookies.split(';')) {
    const at = part.indexOf('=')
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim()
  }
  return null
}

/** What to assign to `document.cookie`: first-party, for the whole site. */
export function cookieFor(name: string, value: string, options: { maxAgeSeconds: number; secure: boolean }): string {
  return `${name}=${value}; Path=/; Max-Age=${options.maxAgeSeconds}; SameSite=Lax${options.secure ? '; Secure' : ''}`
}
