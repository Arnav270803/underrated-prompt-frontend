/** What a skill's page has in boxes: how to install it, what to know before, and the skill itself. */
import { ArrowUpRight, ShieldAlert, TriangleAlert } from 'lucide-react'
import { useMemo } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { FoldButton, FoldingText, useFolding } from '@/components/ui/folding'
import type { SkillDetail } from '@/lib/api/types'
import { cn } from '@/lib/cn'
import { formatNumber } from '@/lib/format'
import { splitForReading } from '@/lib/prompt-utils'
import { CopySkillButton } from './actions'

const BOX = 'overflow-clip rounded-[20px] border border-line bg-card'

/** Every way its author gives, each with what there is to copy. */
export function InstallBox({ skill, className }: { skill: SkillDetail; className?: string }) {
  const { install, requirements, command } = skill
  return (
    <section aria-labelledby="install" className={cn(BOX, className)}>
      <div className="flex min-h-[73px] items-center justify-between gap-3 border-b border-line py-3.5 pl-5 pr-3.5 sm:py-4 sm:pl-6 sm:pr-4">
        <h2 id="install" className="text-[17px] font-semibold tracking-[-0.01em] text-fg">
          Install
        </h2>
        {command && <CopySkillButton skill={skill} text={command} label="Copy install" done="Install command copied" variant="primary" />}
      </div>
      <ul className="space-y-5 px-5 py-5 sm:px-6">
        {install.map((step, i) => (
          <li key={`${step.label}-${i}`}>
            <p className="text-[13.5px] font-semibold text-fg-2">{step.label}</p>
            {step.command && (
              <div className="mt-2 flex items-start gap-1 rounded-[10px] border border-line bg-inset p-1 pl-0">
                <pre tabIndex={0} aria-label={step.label} className="min-w-0 flex-1 overflow-x-auto px-3.5 py-2 font-mono text-[13px] leading-[1.7] text-fg-2 max-sm:whitespace-pre-wrap max-sm:break-words">
                  {step.command}
                </pre>
                <CopySkillButton skill={skill} text={step.command} label={`Copy: ${step.label}`} done="Copied" variant="icon" />
              </div>
            )}
            {step.text && <p className="mt-1 break-words text-[14.5px] leading-relaxed text-fg-2">{step.text}</p>}
          </li>
        ))}
      </ul>
      {requirements && (
        <p className="break-words border-t border-line px-5 py-4 text-[14px] leading-relaxed text-fg-2 sm:px-6">
          <span className="font-semibold text-fg">Needs: </span>
          {requirements}
        </p>
      )}
      <p className="flex items-start gap-2.5 border-t border-line px-5 py-3.5 text-[13px] leading-snug text-muted sm:px-6">
        <ShieldAlert className="mt-px size-4 shrink-0" aria-hidden />
        Your agent follows what a skill says, and some bring scripts. Read it before you install it.
      </p>
    </section>
  )
}

export function Caveats({ caveats, className }: { caveats: readonly string[]; className?: string }) {
  if (!caveats.length) return null
  return (
    <section aria-labelledby="caveats" className={cn('rounded-[20px] border border-line bg-card p-5 sm:px-6', className)}>
      <h2 id="caveats" className="flex items-center gap-2 text-[15px] font-semibold">
        <TriangleAlert className="size-[18px] text-warning" aria-hidden />
        Good to know
      </h2>
      <ul className="mt-2.5 space-y-1.5">
        {caveats.map((caveat) => (
          <li key={caveat} className="relative break-words pl-[18px] text-[14.5px] leading-relaxed text-fg-2 before:absolute before:left-[3px] before:top-[0.68em] before:size-[5px] before:rounded-full before:bg-line-3 before:content-['']">
            {caveat}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The whole SKILL.md, word for word: what there is to read before installing it. */
export function SkillText({ skill, className }: { skill: SkillDetail; className?: string }) {
  const folding = useFolding()
  const parts = useMemo(() => splitForReading(skill.body), [skill.body])
  const source = skill.credit?.sourceUrl
  return (
    <section ref={folding.box} aria-labelledby="skill-text" className={cn(BOX, 'scroll-mt-[122px] lg:scroll-mt-[82px]', className)}>
      <div
        className={cn(
          'flex items-center justify-between gap-3 border-b border-line bg-card py-3.5 pl-5 pr-3.5 sm:py-4 sm:pl-6 sm:pr-4',
          folding.expanded && 'lg:sticky lg:top-[66px] lg:z-10',
        )}
      >
        <div className="min-w-0">
          <h2 id="skill-text" className="text-[17px] font-semibold tracking-[-0.01em] text-fg">
            SKILL.md
          </h2>
          <p className="mt-0.5 text-[12.5px] tabular-nums text-faint">{formatNumber(skill.body.length)} characters</p>
        </div>
        <CopySkillButton skill={skill} text={skill.body} label="Copy" done="SKILL.md copied" variant="secondary" />
      </div>
      <FoldingText folding={folding} id="skill-md" label="Text of the skill">
        {parts.map((part, i) => (
          <span key={i} className={part.kind === 'heading' ? 'font-semibold text-fg' : undefined}>
            {part.kind === 'var' ? part.raw : part.value}
          </span>
        ))}
      </FoldingText>
      {(source || folding.long) && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line p-3.5 sm:px-4">
          {source && (
            <a href={source} target="_blank" rel="noopener noreferrer" className={buttonClass('outline', 'md', 'h-11 max-sm:flex-1 max-sm:px-3 sm:h-10')}>
              View the source
              <ArrowUpRight className="size-4 text-muted" aria-hidden />
            </a>
          )}
          {folding.long && <FoldButton folding={folding} controls="skill-md" label="Show the whole file" />}
        </div>
      )}
    </section>
  )
}
