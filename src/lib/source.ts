/**
 * Where this browser first came from, and when it last told the server (docs: src/contract/sources.ts).
 *
 * On the first visit the source is `?ref=` (taaft, betalist, x ...), else the referring site's host, else "direct". It is
 * kept next to the visitor ID and never replaced (first-touch). The first heartbeat of each IST calendar day carries it
 * and, once the server has answered, is remembered by day: that is the one ping per browser per day. Returning visitors
 * are counted by the server from those days.
 *
 * Pure apart from the store it is given, so it can be tested without a browser (see src/lib/visitor-id.ts).
 */
import { cleanSource, SOURCE_DIRECT } from '../contract/sources.ts'

/** What it keeps: a string by name. localStorage in the app. */
export interface SourceStore {
  read(key: string): string | null
  write(key: string, value: string): void
}

export const SOURCE_KEY = 'up:src'
export const PING_DAY_KEY = 'up:srcday'

/** Hosts that are this site (not a source): the domain, its www, and CloudFront's own address. */
const OWN_HOSTS = [/(^|\.)uprompt\.in$/, /\.cloudfront\.net$/]

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000
/** The calendar day in India, `2026-11-14`: the day the server counts a visit on. */
export const istDay = (at: number): string => new Date(at + IST_OFFSET_MS).toISOString().slice(0, 10)

/** The `?ref=` of a URL's query string, cleaned (lowercase, a-z 0-9 _ -, at most 32 characters), or null. */
export function refParam(search: string): string | null {
  return cleanSource(new URLSearchParams(search).get('ref'))
}

/** The host a visitor came from, as a source: "www.news.ycombinator.com" becomes "news-ycombinator-com". Null for this site, or none. */
export function referrerSource(referrer: string, ownHost = ''): string | null {
  let host: string
  try {
    host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return null
  }
  if (!host || host === ownHost.replace(/^www\./, '') || OWN_HOSTS.some((own) => own.test(host))) return null
  return cleanSource(host.replace(/\./g, '-'))
}

/** What this page's address says about where the visitor came from: ?ref=, else the referrer, else "direct". */
export function detectSource(page: { search: string; referrer: string; host?: string }): string {
  return refParam(page.search) ?? referrerSource(page.referrer, page.host) ?? SOURCE_DIRECT
}

const safeRead = (store: SourceStore, key: string): string | null => {
  try {
    return store.read(key)
  } catch {
    return null
  }
}

/**
 * This browser's source. Kept the first time; after that whatever was kept is returned, whatever this page says. Where
 * nothing can be kept, it is this page's own.
 */
export function firstTouchSource(store: SourceStore, page: Parameters<typeof detectSource>[0]): string {
  const kept = cleanSource(safeRead(store, SOURCE_KEY))
  if (kept) return kept
  const found = detectSource(page)
  try {
    store.write(SOURCE_KEY, found)
  } catch {
    /* blocked or full: it is told once per page instead */
  }
  return found
}

/** Whether this browser has still to tell the server about today (IST). */
export const pingDue = (store: SourceStore, now: number): boolean => safeRead(store, PING_DAY_KEY) !== istDay(now)

/** The server took today's ping. `sentAt`: when it went out, so one sent before midnight counts for that day. */
export function pingDone(store: SourceStore, sentAt: number): void {
  try {
    store.write(PING_DAY_KEY, istDay(sentAt))
  } catch {
    /* it is sent again with the next heartbeat; the server writes a day once */
  }
}