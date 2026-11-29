/**
 * The browser's anonymous visitor ID: a random UUID, created on the first visit and kept. The Visitors counter counts
 * each one once, ever; it also powers Live, impressions, uses, copies and likes. It is not linked to the account, and no
 * IP address is stored with it.
 *
 * It is kept in localStorage. The fallback is a first-party cookie with the same ID, which the server sets with every
 * heartbeat reply (docs/ARCHITECTURE.md §4.6 in the backend repo): browsers that delete what scripts stored (Safari, a
 * week after the last visit) leave that one alone. Only where localStorage can't be used at all does the app set the
 * cookie itself. A browser that refuses both has an ID for as long as the page is open, and isn't counted.
 */
import { VISITOR_COOKIE } from '@/contract/visitor'
import { cookieFor, type Identity, type IdStore, readCookie, VisitorIdentity } from './visitor-id'

const KEY = 'up:vid'

const local: IdStore = {
  read: () => window.localStorage.getItem(KEY),
  write: (id) => window.localStorage.setItem(KEY, id),
}

const cookie: IdStore = {
  read: () => readCookie(document.cookie, VISITOR_COOKIE.name),
  write: (id) => {
    const { name, maxAgeSeconds } = VISITOR_COOKIE
    document.cookie = cookieFor(name, id, { maxAgeSeconds, secure: window.location.protocol === 'https:' })
  },
}

const identity = new VisitorIdentity([local, cookie])

export const visitorIdentity = (): Identity => identity.get()

export const getVisitorId = (): string => identity.get().id
