const KEY = 'up:vid'
/** What the server accepts as a visitor ID (an RFC 9562 UUID, like zod's z.uuid()). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
let memoryId: string | null = null

/** A random version-4 UUID, also where crypto.randomUUID is missing (Safari before 15.4). */
function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/**
 * The browser's anonymous visitor ID: a random UUID created on the first visit and kept in localStorage.
 * The Visitors counter counts each one once, ever; it also powers Live, view counts, copy counts and likes.
 * It is not linked to the account, and no IP address or cookie is stored with it.
 */
export function getVisitorId(): string {
  try {
    let id = window.localStorage.getItem(KEY)
    // A damaged value would make the server refuse every request from this browser.
    if (!id || !UUID.test(id)) {
      id = newId()
      window.localStorage.setItem(KEY, id)
    }
    return id
  } catch {
    // Storage blocked (some private windows): count this tab as a visitor for this session only.
    memoryId ??= newId()
    return memoryId
  }
}
