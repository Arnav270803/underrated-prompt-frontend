/**
 * Impressions: a card at least half on screen for a second without a break, in a visible tab. One observer watches
 * every card on the page; counting once a day happens in src/lib/metrics.ts.
 *
 * For any published item, not just prompts: give its card the ref from `useImpression(id)`.
 */
import { type RefObject, useEffect, useRef } from 'react'
import { DwellTracker } from './dwell'
import { recordSeen } from './metrics'

const VISIBLE_SHARE = 0.5
const DWELL_MS = 1000

const cards = new Map<Element, string>()
const tracker = new DwellTracker<Element>(recordSeen, DWELL_MS)
let observer: IntersectionObserver | null = null
let covered = ''

/** The part of the window that bars cover (the top bar; on phones the tab bar too) doesn't show the cards under it. */
function coveredMargins(): string {
  const height = (bar: string) => document.querySelector<HTMLElement>(`[data-bar="${bar}"]`)?.offsetHeight ?? 0
  return `-${height('top')}px 0px -${height('bottom')}px 0px`
}

function onChange(entries: IntersectionObserverEntry[]) {
  for (const { target, intersectionRatio } of entries) {
    const id = cards.get(target)
    if (id && intersectionRatio >= VISIBLE_SHARE) tracker.show(target, id)
    else tracker.hide(target)
  }
}

function observe() {
  covered = coveredMargins()
  tracker.clear()
  observer?.disconnect()
  observer = new IntersectionObserver(onChange, { threshold: VISIBLE_SHARE, rootMargin: covered })
  for (const card of cards.keys()) observer.observe(card)
}

const onVisibility = () => (document.visibilityState === 'visible' ? tracker.resume() : tracker.pause())
const onResize = () => {
  if (coveredMargins() !== covered) observe()
}

/** Watches one card. Returns how to stop. */
function watch(card: Element, id: string): (() => void) | undefined {
  if (typeof IntersectionObserver === 'undefined') return
  cards.set(card, id)
  if (observer) observer.observe(card)
  else {
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('resize', onResize, { passive: true })
    observe()
  }
  return () => {
    cards.delete(card)
    observer?.unobserve(card)
    tracker.hide(card)
  }
}

/** The ref for an item's card. `null`: a card that isn't of anything published (a preview). */
export function useImpression<T extends Element>(id: string | null): RefObject<T | null> {
  const ref = useRef<T>(null)
  useEffect(() => {
    const card = ref.current
    return card && id ? watch(card, id) : undefined
  }, [id])
  return ref
}
