/**
 * What was deleted in this browser. The public files have it for a minute or two longer, until the publisher has run and the
 * CDN has caught up: a list that is read in the meantime is shown without it, and its page isn't there any more.
 */
import type { Prompt, Skill } from './api/types'
import { createStore } from './storage'

interface Deleted {
  id: string
  at: number
}

/** Far longer than any file takes. (An ID is never used again, so it doesn't have to be exact.) */
const KEEP_MS = 24 * 3_600_000
const MAX_KEPT = 200

const store = createStore<Deleted[]>('up:deleted', [], (stored) =>
  (Array.isArray(stored) ? stored : []).flatMap((entry: Partial<Deleted> | null) =>
    entry && typeof entry.id === 'string' && typeof entry.at === 'number' ? [{ id: entry.id, at: entry.at }] : [],
  ),
)

export function markDeleted(id: string, now = Date.now()): void {
  store.set((prev) => [{ id, at: now }, ...prev.filter((entry) => entry.id !== id && now - entry.at < KEEP_MS)].slice(0, MAX_KEPT))
}

export const isDeleted = (id: string, now = Date.now()): boolean => store.get().some((entry) => entry.id === id && now - entry.at < KEEP_MS)

/** The same list, without what was deleted here. */
export function withoutDeleted<T extends Pick<Prompt | Skill, 'id'>>(items: T[]): T[] {
  return store.get().length ? items.filter(({ id }) => !isDeleted(id)) : items
}
