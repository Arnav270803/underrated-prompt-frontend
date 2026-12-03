import { useIsFetching, type Query } from '@tanstack/react-query'
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useNavigation } from 'react-router'
import { busy } from '@/lib/busy'
import { createDelayed, type Delayed, type Phase } from '@/lib/delayed'

/** Quick pages show nothing; what is shown doesn't flash. */
export const TOP_PROGRESS = { delay: 200, min: 320, finish: 420 }

/** What a page can't do without. (Not the counters, the profile, or what is under a page.) */
const PAGE_DATA = new Set([
  ...['feed', 'trending', 'prompt', 'search-index', 'search-engine', 'skills', 'skill', 'creator'],
  ...['my-submissions', 'my-skills', 'admin-queue', 'admin-reports', 'admin-avatars', 'admin-choice', 'admin-visitors'],
])

/** Read for the first time, or one page more of it. What is only being read again is on the screen already. */
export function isFirstRead({ queryKey, state }: Pick<Query, 'queryKey' | 'state'>): boolean {
  return PAGE_DATA.has(String(queryKey[0])) && (state.data === undefined || Boolean(state.fetchMeta?.fetchMore))
}

export function useDelayed(waiting: boolean, options = TOP_PROGRESS): Phase {
  const [phase, setPhase] = useState<Phase>('idle')
  const delayed = useRef<Delayed | null>(null)
  useEffect(() => {
    const current = createDelayed(options, setPhase)
    delayed.current = current
    return () => current.stop()
  }, [options])
  useEffect(() => delayed.current?.setBusy(waiting), [waiting])
  return phase
}

const lessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** A thin line across the top while a page, or what is on it, takes longer than a moment. */
export function TopProgress() {
  const navigating = useNavigation().state !== 'idle'
  const reading = useIsFetching({ predicate: isFirstRead }) > 0
  const loading = useSyncExternalStore(busy.subscribe, busy.get, busy.get)
  return <ProgressLine phase={useDelayed(navigating || reading || loading)} />
}

export function ProgressLine({ phase }: { phase: Phase }) {
  const line = useRef<HTMLSpanElement>(null)
  const visible = phase === 'shown' || phase === 'finishing'

  // It runs ahead and slows down, as nobody knows how long it takes; done, it goes to its end and fades. Where less motion is
  // asked for (or there is no such thing as `animate`) it just is there, and goes.
  useLayoutEffect(() => {
    const element = line.current
    if (!element || phase !== 'shown' || lessMotion() || typeof element.animate !== 'function') return
    const run = element.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(0.94)' }], {
      duration: 9_000,
      easing: 'cubic-bezier(0.06, 0.72, 0.12, 1)',
      fill: 'both',
    })
    // (Ended early, it says so.)
    run.finished?.catch(() => undefined)
    return () => {
      const from = getComputedStyle(element).transform
      run.cancel()
      element.animate([{ transform: from }, { transform: 'scaleX(1)' }], { duration: 180, easing: 'ease-out' })
    }
  }, [phase])

  if (!visible) return null
  return (
    <div
      role="progressbar"
      aria-label="Loading"
      className={`pointer-events-none fixed inset-x-0 top-0 z-[65] h-[2px] motion-safe:transition-opacity motion-safe:duration-[240ms] motion-safe:delay-[160ms] ${phase === 'finishing' ? 'opacity-0' : ''}`}
    >
      <span ref={line} className="block h-full origin-left bg-accent" />
    </div>
  )
}
