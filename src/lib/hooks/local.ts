import { useCallback, useMemo } from 'react'
import { PROMPT_TYPES } from '@/contract/catalog'
import type { Prompt, PromptType } from '../api/types'
import { createStore, useStore } from '../storage'
import type { PromptTraits, TasteSignals } from '../taste'

/* ---------------------------------------------------------------- saved, liked, copied */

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
  const toggle = useCallback((prompt: Prompt) => {
    let nowSaved = false
    savedStore.set((prev) => {
      nowSaved = !prev.includes(prompt.id)
      return nowSaved ? [prompt.id, ...prev] : prev.filter((x) => x !== prompt.id)
    })
    if (nowSaved) notePrompt(prompt)
    return nowSaved
  }, [])
  return { ids, isSaved, toggle }
}

export function useLiked() {
  const ids = useStore(likedStore)
  const isLiked = useCallback((id: string) => ids.includes(id), [ids])
  return { ids, isLiked }
}

export const likedIds = {
  add: (prompt: Prompt) => {
    likedStore.set((prev) => (prev.includes(prompt.id) ? prev : [...prev, prompt.id]))
    notePrompt(prompt)
  },
  remove: (prompt: Prompt) => likedStore.set((prev) => prev.filter((x) => x !== prompt.id)),
}

export const copiedIds = {
  has: (id: string) => copiedStore.get().includes(id),
  add: (prompt: Prompt) => {
    copiedStore.set((prev) => (prev.includes(prompt.id) ? prev : [...prev, prompt.id]))
    notePrompt(prompt)
  },
}

/* ---------------------------------------------------------------- the numbers on cards */

/** Whether cards show their impressions and people used. Off until someone turns it on; then on everywhere. */
const showStatsStore = createStore<boolean>('up:show-stats', false, (stored) => stored === true)

export function useShowStats(): { shown: boolean; toggle: () => void } {
  const shown = useStore(showStatsStore)
  const toggle = useCallback(() => showStatsStore.set((prev) => !prev), [])
  return { shown, toggle }
}

/* ---------------------------------------------------------------- what your taste is made from */

/** A prompt this browser did something with: just enough about it for the taste, so that needs nothing from the network. */
interface NotedPrompt extends PromptTraits {
  id: string
  opened?: boolean
  used?: boolean
}

/** The most recent ones; a few dozen KB at the very most. */
const MAX_NOTED = 300
const TYPES: ReadonlySet<unknown> = new Set(PROMPT_TYPES)
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [])

/** Newest first. Stays in this browser: it is never sent anywhere. */
const notedStore = createStore<NotedPrompt[]>('up:taste', [], (stored) =>
  (Array.isArray(stored) ? stored : []).slice(0, MAX_NOTED).flatMap((entry: Partial<NotedPrompt> | null) => {
    if (!entry || typeof entry.id !== 'string' || !TYPES.has(entry.type)) return []
    const { id, type, tools, tags, opened, used } = entry
    return [{ id, type: type as PromptType, tools: strings(tools), tags: strings(tags), ...(opened && { opened }), ...(used && { used }) }]
  }),
)

/** Notes a prompt that was saved, liked or copied, or (with a mark) whose page was opened, or that was opened in a tool. */
export function notePrompt({ id, type, tools, tags }: Prompt, mark?: 'opened' | 'used'): void {
  // Already the newest, with this mark: nothing to write.
  const newest = notedStore.get()[0]
  if (newest?.id === id && (!mark || newest[mark])) return
  notedStore.set((prev) => {
    const before = prev.find((entry) => entry.id === id)
    const entry: NotedPrompt = { ...before, id, type, tools, tags, ...(mark && { [mark]: true }) }
    return [entry, ...prev.filter((other) => other !== before)].slice(0, MAX_NOTED)
  })
}

/** Something was deleted for good: nothing here names it any more. */
export function forgetLocally(id: string): void {
  for (const store of [savedStore, likedStore, copiedStore]) {
    if (store.get().includes(id)) store.set((prev) => prev.filter((other) => other !== id))
  }
  if (notedStore.get().some((entry) => entry.id === id)) notedStore.set((prev) => prev.filter((entry) => entry.id !== id))
}

const NONE: readonly Prompt[] = []

/** Everything the taste is made from. `prompts`: ones already on the page, for lists older than the notes. */
export function useTasteInputs(prompts: readonly Prompt[] = NONE): { signals: TasteSignals; traits: ReadonlyMap<string, PromptTraits> } {
  const saved = useStore(savedStore)
  const liked = useStore(likedStore)
  const copied = useStore(copiedStore)
  const noted = useStore(notedStore)
  return useMemo(() => {
    const ids = (mark: 'opened' | 'used') => noted.filter((entry) => entry[mark]).map((entry) => entry.id)
    const traits = new Map<string, PromptTraits>([...prompts, ...noted].map((prompt) => [prompt.id, prompt]))
    return { signals: { saved, liked, copied, used: ids('used'), opened: ids('opened') }, traits }
  }, [saved, liked, copied, noted, prompts])
}

/** Every prompt this browser has done something with, for offering something else ("Surprise me"). */
export function knownIds(): Set<string> {
  return new Set([...savedStore.get(), ...likedStore.get(), ...copiedStore.get(), ...notedStore.get().map((entry) => entry.id)])
}
