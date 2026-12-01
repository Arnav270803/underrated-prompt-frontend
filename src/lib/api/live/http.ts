/**
 * The two ways the live client reaches the backend:
 *   readFile   public JSON files the publisher writes (/data/…), served by the CDN
 *   call       the API (/api/…), for every write and the signed-in reads
 */
import { getVisitorId } from '../../visitor'
import { ApiError } from '../types'

/** Where the signed-in user's ID token comes from (set by the AuthProvider). */
let tokenSource: () => Promise<string | null> = async () => null

export function setTokenSource(source: () => Promise<string | null>): void {
  tokenSource = source
}

interface ErrorBody {
  error?: { code?: string; message?: string; fields?: Record<string, string> }
}

export async function call<T>(method: string, path: string, options: { body?: unknown; auth?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { 'X-Visitor-Id': getVisitorId() }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (options.auth) {
    const token = await tokenSource()
    if (!token) throw new ApiError('Sign in first.', 401, 'unauthorized')
    headers.Authorization = `Bearer ${token}`
  }

  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0, 'network')
  }

  const text = await response.text()
  let json: unknown = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }
  if (!response.ok) {
    const error = (json as ErrorBody | null)?.error
    const message =
      error?.message ??
      (response.status === 429
        ? 'Lots of activity right now. Try again in a moment.'
        : 'Something went wrong on our side. Please try again.')
    throw new ApiError(message, response.status, error?.code, error?.fields)
  }
  return json as T
}

/**
 * Sends something without waiting for a reply, even while the page closes. A beacon can't carry headers, so whatever
 * the server needs (the visitor ID too) is in the body. Returns false if the browser wouldn't send it.
 */
export function beacon(path: string, body: unknown): boolean {
  const url = `/api${path}`
  const json = JSON.stringify(body)
  try {
    if (navigator.sendBeacon(url, new Blob([json], { type: 'application/json' }))) return true
  } catch {
    /* no beacons here: the next best thing */
  }
  try {
    const headers = { 'Content-Type': 'application/json' }
    fetch(url, { method: 'POST', headers, body: json, keepalive: true }).catch(() => undefined)
    return true
  } catch {
    return false
  }
}

const files = new Map<string, { at: number; value: Promise<unknown> }>()

/**
 * A public file, or null if it doesn't exist (404). Repeated reads within `maxAgeMs` share one request,
 * so a page that needs the same file twice (a prompt and its related cards) fetches it once.
 *
 * Each read asks the CDN for its current version (`no-cache`: a tiny 304 when nothing changed), never a copy the
 * browser kept from earlier. Otherwise a busy list like All could look older than a category opened for the
 * first time, and miss a prompt that the category already shows.
 */
export function readFile<T>(path: string, maxAgeMs = 10_000): Promise<T | null> {
  const cached = files.get(path)
  if (cached && Date.now() - cached.at < maxAgeMs) return cached.value as Promise<T | null>
  const value = (async () => {
    let response: Response
    try {
      response = await fetch(`/${path}`, { cache: 'no-cache' })
    } catch {
      throw new ApiError("Can't reach the server. Check your connection and try again.", 0, 'network')
    }
    if (response.status === 404 || response.status === 403) {
      // (Left unread, the request would stay open.)
      void response.body?.cancel()
      return null
    }
    if (!response.ok) throw new ApiError('Could not load this page. Try again in a moment.', response.status)
    return (await response.json()) as T
  })()
  files.set(path, { at: Date.now(), value })
  value.catch(() => files.delete(path))
  return value
}

/** Forget cached files, e.g. after an approval, so the next read sees the publisher's new version. */
export function forgetFiles(): void {
  files.clear()
}
