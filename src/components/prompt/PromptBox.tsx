import { ArrowUpRight, ChevronDown } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Button, buttonClass } from '@/components/ui/Button'
import { inputClass } from '@/components/ui/Field'
import type { Prompt } from '@/lib/api/types'
import { OPEN_IN } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { formatNumber } from '@/lib/format'
import { notePrompt } from '@/lib/hooks/local'
import { recordUsed } from '@/lib/metrics'
import { fillVariables } from '@/lib/prompt-utils'
import { CopyPromptButton } from './actions'
import { HighlightedPrompt } from './bits'

/** A long prompt is this tall until someone asks for all of it... */
const FOLDED = 430
/** ...and one that is only a little longer is simply shown. */
const SLACK = 110

/** Rows without a hole in them. */
const blankColumns = (blanks: number) => (blanks === 1 ? '' : blanks === 2 || blanks === 4 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 md:grid-cols-3')

/** The prompt, once: its text, the blanks to fill in, and what to do with it. */
export function PromptBox({ prompt, className }: { prompt: Prompt; className?: string }) {
  const [values, setValues] = useState<Record<string, string>>({})
  const [expanded, setExpanded] = useState(false)
  const [long, setLong] = useState(false)
  const box = useRef<HTMLElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const [text, height] = useHeight<HTMLDivElement>()
  const filled = useMemo(() => fillVariables(prompt.body, values), [prompt.body, values])
  const openIn = OPEN_IN.filter((target) => target.matches.some((tool) => prompt.tools.includes(tool)))
  const hasValues = Object.values(values).some((v) => v.trim())
  const blanks = prompt.variables.length
  const folded = long && !expanded

  // (Not while the blanks are being filled in: it would fold under the hands of whoever is typing.)
  useLayoutEffect(() => {
    if (!hasValues) setLong(height > FOLDED + SLACK)
  }, [height, hasValues])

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

  return (
    <section ref={box} aria-labelledby="the-prompt" className={cn('scroll-mt-[122px] overflow-clip rounded-[20px] border border-line bg-card lg:scroll-mt-[82px]', className)}>
      <div
        className={cn(
          'flex items-center justify-between gap-3 border-b border-line bg-card py-3.5 pl-5 pr-3.5 sm:py-4 sm:pl-6 sm:pr-4',
          // All of a long one: the button to copy it comes along, under the top bar.
          expanded && 'lg:sticky lg:top-[66px] lg:z-10',
        )}
      >
        <div className="min-w-0">
          <h2 id="the-prompt" className="text-[17px] font-semibold tracking-[-0.01em] text-fg">
            The prompt
          </h2>
          <p className="mt-0.5 text-[12.5px] tabular-nums text-faint">
            {formatNumber(prompt.body.length)} characters
            {blanks > 0 && <span className="max-sm:hidden">{` · ${blanks} ${blanks === 1 ? 'blank' : 'blanks'}`}</span>}
          </p>
        </div>
        <CopyPromptButton prompt={prompt} text={filled} variant="primary" />
      </div>

      {blanks > 0 && (
        <div className="border-b border-line bg-white/[0.015] px-5 pb-5 pt-4 sm:px-6">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[13px] font-semibold text-fg-2">Fill in the blanks</p>
            {hasValues && (
              <button type="button" onClick={() => setValues({})} className="-mx-2 -my-2 px-2 py-2 text-[12.5px] font-medium text-muted hover:text-fg">
                Clear
              </button>
            )}
          </div>
          <div className={cn('grid gap-x-2.5 gap-y-3', blankColumns(blanks))}>
            {prompt.variables.map((name) => (
              <label key={name} className="block min-w-0">
                <span className="mb-1 block truncate text-[12px] font-medium text-muted">{name}</span>
                <input
                  value={values[name] ?? ''}
                  onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}
                  // (16 px on phones: anything smaller makes iPhones zoom in.)
                  className={cn(inputClass, 'h-11 max-sm:text-[16px] sm:h-10')}
                  placeholder={`Your ${name}`}
                />
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="relative">
        {/* A mouse scrolls it in place. On a touch screen that would catch the page's own scrolling: there it waits to be opened. */}
        <div
          ref={scroller}
          id="the-prompt-text"
          {...(folded && { role: 'group', 'aria-label': 'Text of the prompt', tabIndex: 0 })}
          style={folded ? { maxHeight: FOLDED } : undefined}
          className={cn('-outline-offset-2', folded && 'overflow-y-auto pointer-coarse:overflow-hidden')}
        >
          <div ref={text} className="whitespace-pre-wrap break-words px-5 pb-6 pt-5 font-mono text-[13.5px] leading-[1.8] text-fg-2 sm:px-6 sm:text-[14px]">
            <HighlightedPrompt body={prompt.body} values={values} headings />
          </div>
          {/* The last line scrolls clear of the fade. */}
          {folded && <div aria-hidden className="h-8" />}
        </div>
        {folded && <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-linear-to-t from-card to-transparent" />}
      </div>

      {(openIn.length > 0 || long) && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line p-3.5 sm:px-4">
          {openIn.map((target) => (
            <a
              key={target.id}
              href={target.url(filled)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                recordUsed(prompt.id)
                notePrompt(prompt, 'used')
              }}
              className={buttonClass('outline', 'md', 'h-11 max-sm:flex-1 max-sm:px-3 sm:h-10')}
            >
              Open in {target.label}
              <ArrowUpRight className="size-4 text-muted" aria-hidden />
            </a>
          ))}
          {long && (
            <Button variant="ghost" aria-expanded={expanded} aria-controls="the-prompt-text" onClick={expanded ? fold : unfold} className="h-11 max-sm:w-full sm:ml-auto sm:h-10">
              {expanded ? 'Show less' : 'Show the whole prompt'}
              <ChevronDown className={cn('size-4 transition-transform duration-200', expanded && 'rotate-180')} aria-hidden />
            </Button>
          )}
        </div>
      )}
    </section>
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
