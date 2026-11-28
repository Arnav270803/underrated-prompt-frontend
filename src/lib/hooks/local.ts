import { useCallback } from 'react'
import { createStore, useStore } from '../storage'

/** A list of prompt IDs, whatever state the stored one is in. */
const idList = (key: string) =>
  createStore<string[]>(key, [], (stored) => (Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : []))

/** Saved prompts live in this browser only: no account needed. Newest first. */
const savedStore = idList('up:saved')
/** Prompts this browser has liked / copied, so the UI knows without asking the server. */
const likedStore = idList('up:liked')
const copiedStore = idList('up:copied')

export function useSaved() {
  const ids = useStore(savedStore)
  const isSaved = useCallback((id: string) => ids.includes(id), [ids])
  const toggle = useCallback((id: string) => {
    let nowSaved = false
    savedStore.set((prev) => {
      nowSaved = !prev.includes(id)
      return nowSaved ? [id, ...prev] : prev.filter((x) => x !== id)
    })
    return nowSaved
  }, [])
  return { ids, isSaved, toggle }
}

export function useLiked() {
  const ids = useStore(likedStore)
  const isLiked = useCallback((id: string) => ids.includes(id), [ids])
  return { ids, isLiked }
}

/** Everything this browser has saved, liked and copied (your taste is made from it, here in the browser). */
export function useSignals(): { saved: string[]; liked: string[]; copied: string[] } {
  return { saved: useStore(savedStore), liked: useStore(likedStore), copied: useStore(copiedStore) }
}

/** The same, as one set, for leaving out what this browser already knows. */
export function knownIds(): Set<string> {
  return new Set([...savedStore.get(), ...likedStore.get(), ...copiedStore.get()])
}

export const likedIds = {
  add: (id: string) => likedStore.set((prev) => (prev.includes(id) ? prev : [...prev, id])),
  remove: (id: string) => likedStore.set((prev) => prev.filter((x) => x !== id)),
}

export const copiedIds = {
  has: (id: string) => copiedStore.get().includes(id),
  add: (id: string) => copiedStore.set((prev) => (prev.includes(id) ? prev : [...prev, id])),
}
