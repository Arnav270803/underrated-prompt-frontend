import { ArrowUpRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { inputClass } from '@/components/ui/Field'
import { FoldButton, FoldingText, useFolding } from '@/components/ui/folding'
import type { Prompt } from '@/lib/api/types'
import { OPEN_IN } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { formatNumber } from '@/lib/format'
import { notePrompt } from '@/lib/hooks/local'
import { recordUsed } from '@/lib/metrics'
import { fillVariables } from '@/lib/prompt-utils'
import { CopyPromptButton } from './actions'
import { HighlightedPrompt } from './bits'

/** Rows without a hole in them. */
const blankColumns = (blanks: number) => (blanks === 1 ? '' : blanks === 2 || blanks === 4 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 md:grid-cols-3')

/** The prompt, once: its text, the blanks to fill in, and what to do with it. */
export function PromptBox({ prompt, className }: { prompt: Prompt; className?: string }) {
  const [values, setValues] = useState<Record<string, string>>({})
  const filled = useMemo(() => fillVariables(prompt.body, values), [prompt.body, values])
  const openIn = OPEN_IN.filter((target) => target.matches.some((tool) => prompt.tools.includes(tool)))
  const hasValues = Object.values(values).some((v) => v.trim())
  const blanks = prompt.variables.length
  // (Not while the blanks are being filled in: it would fold under the hands of whoever is typing.)
  const folding = useFolding(hasValues)
  const { long, expanded } = folding

  return (
    <section ref={folding.box} aria-labelledby="the-prompt" className={cn('scroll-mt-[122px] overflow-clip rounded-[20px] border border-line bg-card lg:scroll-mt-[82px]', className)}>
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

      <FoldingText folding={folding} id="the-prompt-text" label="Text of the prompt">
        <HighlightedPrompt body={prompt.body} values={values} headings />
      </FoldingText>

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
          {long && <FoldButton folding={folding} controls="the-prompt-text" label="Show the whole prompt" />}
        </div>
      )}
    </section>
  )
}
