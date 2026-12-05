import { useEffect, useState } from 'react'
import { afterBoot } from '@/lib/boot'

/** How long after the name appears the line starts to draw. (Its drawing, 1.05 s ease-out, is in the CSS: `.squiggle`.) */
export const SQUIGGLE_DELAY_MS = 200

/**
 * The line, by hand: a small dip, a long crest, and down a little at the end, from the foot of the "P" to the tail of the
 * "s". A hundred units are one em of the name; the crest passes just under the tail of the "p".
 */
const LINE = 'M4 11C22 12.4 46 12.4 76 10.6C106 8.8 134 7.3 168 7.4C206 7.5 258 10.9 293 13'

type State = 'waiting' | 'drawing' | 'drawn'

/**
 * Once a visit. Back on the home page later, or with a filter (the name is no longer the page's heading, so it is made
 * again), it is simply there.
 */
const visit = { drawn: false }

/** A new visit, as far as the line knows: for tests. */
export function newVisit(): void {
  visit.drawn = false
}

const lessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The orange line under "Prompts" in the home page's name, drawn by hand. It draws itself from the left a moment after the
 * name appears: after the loading screen has gone (`afterBoot`), never behind it. Where less motion is asked for it is
 * simply there. Decoration: hidden from screen readers, and it takes no room in the line (a mark on the baseline at the
 * start of the word, with the line hanging from it; its sizes are in em, so it follows the name at every size).
 */
export function Squiggle() {
  const [state, setState] = useState<State>(() => (visit.drawn || lessMotion() ? 'drawn' : 'waiting'))

  useEffect(() => {
    if (state !== 'waiting') return
    let timer: ReturnType<typeof setTimeout> | undefined
    const cancel = afterBoot(() => {
      timer = setTimeout(() => {
        visit.drawn = true
        setState('drawing')
      }, SQUIGGLE_DELAY_MS)
    })
    return () => {
      cancel()
      clearTimeout(timer)
    }
  }, [state])

  return (
    <span className="squiggle" data-state={state}>
      <svg viewBox="0 0 300 16" aria-hidden="true" focusable="false" onAnimationEnd={() => setState('drawn')}>
        <path d={LINE} pathLength={1} />
      </svg>
    </span>
  )
}
