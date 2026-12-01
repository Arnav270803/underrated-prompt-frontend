/** A long text in a box, folded until someone asks for all of it: the prompt on its page, a skill's SKILL.md on its own. */
import { ChevronDown } from 'lucide-react'
import { type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { cn } from '@/lib/cn'

/** A long text is this tall until someone asks for all of it... */
const FOLDED = 430
/** ...and one that is only a little longer is simply shown. */
const SLACK = 110

export interface Folding {
  /** The whole box; give it a scroll margin, for the bars above it. */
  box: RefObject<HTMLElement | null>
  scroller: RefObject<HTMLDivElement | null>
  text: RefObject<HTMLDivElement | null>
  long: boolean
  expanded: boolean
  folded: boolean
  toggle: () => void
}

/** `frozen`: it doesn't start or stop folding now (while the text is being changed: not under the hands of whoever types). */
export function useFolding(frozen = false): Folding {
  const [expanded, setExpanded] = useState(false)
  const [long, setLong] = useState(false)
  const box = useRef<HTMLElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const [text, height] = useHeight<HTMLDivElement>()

  useLayoutEffect(() => {
    if (!frozen) setLong(height > FOLDED + SLACK)
  }, [height, frozen])

  const unfold = () => {
    const read = scroller.current?.scrollTop ?? 0
    flushSync(() => setExpanded(true))
    // What was being read stays where it is.
    window.scrollBy({ top: read, behavior: 'instant' })
  }
  const fold = () => {
    flushSync(() => setExpanded(false))
    // From far down: back to its top, or the page would be left somewhere below it.
    const section = box.current
    if (!section) return
    const below = Number.parseFloat(getComputedStyle(section).scrollMarginTop)
    if (section.getBoundingClientRect().top < below) section.scrollIntoView({ block: 'start', behavior: 'instant' })
  }

  return { box, scroller, text, long, expanded, folded: long && !expanded, toggle: expanded ? fold : unfold }
}

/** The text itself. `label`: what a screen reader calls it while it's a box of its own to scroll. */
export function FoldingText({ folding: { scroller, text, folded }, id, label, children }: { folding: Folding; id: string; label: string; children: ReactNode }) {
  return (
    <div className="relative">
      {/* A mouse scrolls it in place. On a touch screen that would catch the page's own scrolling: there it waits to be opened. */}
      <div
        ref={scroller}
        id={id}
        {...(folded && { role: 'group', 'aria-label': label, tabIndex: 0 })}
        style={folded ? { maxHeight: FOLDED } : undefined}
        className={cn('rounded-sm', folded && 'overflow-y-auto pr-2 pointer-coarse:overflow-hidden')}
      >
        <div ref={text} className="whitespace-pre-wrap break-words pb-2 pt-1 font-mono text-[13.5px] leading-[1.8] text-fg-2 sm:text-[14px]">
          {children}
        </div>
        {/* The last line scrolls clear of the fade. */}
        {folded && <div aria-hidden className="h-16" />}
      </div>
      {folded && <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-ink to-transparent" />}
    </div>
  )
}

/** `label`: what it does while the text is folded ("Show the whole prompt"). */
export function FoldButton({ folding: { expanded, toggle }, controls, label }: { folding: Folding; controls: string; label: string }) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      aria-controls={controls}
      onClick={toggle}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-[14px] font-medium text-fg-2 transition-colors hover:text-fg"
    >
      {expanded ? 'Show less' : label}
      <ChevronDown className={cn('size-4 text-faint transition-transform duration-200', expanded && 'rotate-180')} aria-hidden />
    </button>
  )
}

/** An element's height, kept up to date; known before the first paint, so nothing jumps. */
function useHeight<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [height, setHeight] = useState(0)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => setHeight(element.offsetHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, height] as const
}
