/** The sections of a skill's page: what to know before, how to install it, and the skill itself. */
import { ShieldAlert } from 'lucide-react'
import { useMemo } from 'react'
import { Part } from '@/components/detail/parts'
import { FoldButton, FoldingText, useFolding } from '@/components/ui/folding'
import type { SkillDetail } from '@/lib/api/types'
import { formatNumber } from '@/lib/format'
import { splitForReading } from '@/lib/prompt-utils'
import { CopySkillButton } from './actions'

/** Every way its author gives, each with what there is to copy. */
export function InstallPart({ skill, first }: { skill: SkillDetail; first?: boolean }) {
  const { install, requirements, command } = skill
  return (
    <Part
      id="install"
      title="Install"
      action={command && <CopySkillButton skill={skill} text={command} label="Copy install" done="Install command copied" variant="primary" />}
      first={first}
    >
      <ul className="mt-[18px] space-y-[18px]">
        {install.map((step, i) => (
          <li key={`${step.label}-${i}`}>
            <p className="text-[13.5px] font-medium text-muted">{step.label}</p>
            {step.command && (
              <div className="mt-2 flex items-start rounded-[10px] bg-card p-1 pl-0">
                <pre tabIndex={0} aria-label={step.label} className="min-w-0 flex-1 overflow-x-auto py-[9px] pl-4 pr-2 font-mono text-[13px] leading-[1.7] text-fg-2 max-sm:whitespace-pre-wrap max-sm:break-words">
                  {step.command}
                </pre>
                <CopySkillButton skill={skill} text={step.command} label={`Copy: ${step.label}`} done="Copied" variant="icon" />
              </div>
            )}
            {step.text && <p className="mt-1 max-w-[46em] break-words text-[14.5px] leading-relaxed text-fg-2">{step.text}</p>}
          </li>
        ))}
      </ul>
      {requirements && (
        <p className="mt-[18px] break-words text-[14.5px] leading-relaxed text-fg-2">
          <span className="font-semibold text-fg">Needs: </span>
          {requirements}
        </p>
      )}
      <p className="mt-[18px] flex gap-2.5 text-[13px] leading-normal text-muted">
        <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        Your agent follows what a skill says, and some bring scripts. Read it before you install it.
      </p>
    </Part>
  )
}

export function Caveats({ caveats }: { caveats: readonly string[] }) {
  const [only, ...more] = caveats
  if (!only) return null
  return (
    <section aria-labelledby="caveats" className="mt-[18px] text-[14.5px] leading-[1.6] text-fg-2 sm:mt-7">
      <h2 id="caveats" className="mr-2 inline font-semibold text-fg">
        Good to know
      </h2>{' '}
      {more.length === 0 ? (
        <p className="inline break-words">{only}</p>
      ) : (
        <ul className="mt-1 space-y-1">
          {caveats.map((caveat) => (
            <li key={caveat} className="relative break-words pl-[15px] before:absolute before:left-0 before:top-[0.72em] before:h-px before:w-[7px] before:bg-muted before:content-['']">
              {caveat}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** The whole SKILL.md, word for word: what there is to read before installing it. */
export function SkillText({ skill }: { skill: SkillDetail }) {
  const folding = useFolding()
  const parts = useMemo(() => splitForReading(skill.body), [skill.body])
  return (
    <Part
      id="skill-text"
      title="SKILL.md"
      note={`${formatNumber(skill.body.length)} characters`}
      action={<CopySkillButton skill={skill} text={skill.body} label="Copy" done="SKILL.md copied" variant="text" />}
      box={folding.box}
      stuck={folding.expanded}
    >
      <div className="mt-4">
        <FoldingText folding={folding} id="skill-md" label="Text of the skill">
          {parts.map((part, i) => (
            <span key={i} className={part.kind === 'heading' ? 'font-semibold text-fg' : undefined}>
              {part.kind === 'var' ? part.raw : part.value}
            </span>
          ))}
        </FoldingText>
      </div>
      {folding.long && <FoldButton folding={folding} controls="skill-md" label="Show the whole file" />}
    </Part>
  )
}
