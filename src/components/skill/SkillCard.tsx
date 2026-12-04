import { SquareTerminal } from 'lucide-react'
import { m } from 'motion/react'
import { Link, useNavigate } from 'react-router'
import { AdminChoiceBadge } from '@/components/choice/AdminChoice'
import { CardAuthor } from '@/components/credit/CardAuthor'
import { MoreImages } from '@/components/images/MoreImages'
import { CARD, CARD_FOOTER } from '@/components/prompt/PromptGridSkeleton'
import { CardStats } from '@/components/prompt/stats'
import type { Skill } from '@/lib/api/types'
import { TYPE_BY_ID } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { coverOf } from '@/lib/images'
import { useImpression } from '@/lib/impressions'
import { firstLine, skillPath } from '@/lib/skills'
import { CopySkillButton } from './actions'
import { SKILL_GRID } from './SkillGridSkeleton'

const preloadSkillPage = () => void import('@/pages/SkillPage')

interface SkillCardProps {
  skill: Skill
  index?: number
  /** In a preview (the share form, the review queue): nothing is clickable, and nothing is counted. */
  inert?: boolean
  /** Beside cards that have a picture: no taller than it would be without them. */
  short?: boolean
}

/**
 * A skill in a grid, as quiet as a prompt's card: what it made (if there is a picture of it), what it's called and what it
 * does, the command that installs it with a small copy button in its box, and under a thin line who made it and its numbers.
 */
export function SkillCard({ skill, index = 0, inert = false, short = false }: SkillCardProps) {
  const navigate = useNavigate()
  const ref = useImpression<HTMLElement>(inert ? null : skill.id)
  const path = skillPath(skill)
  const { label, icon: Icon } = TYPE_BY_ID[skill.type]
  const command = skill.command ? firstLine(skill.command) : null
  const cover = coverOf(skill.images)
  const preload = inert ? undefined : preloadSkillPage

  return (
    <m.article
      ref={ref}
      initial={inert ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1], delay: Math.min(index, 14) * 0.028 }}
      onPointerEnter={preload}
      onFocus={preload}
      className={cn(CARD, short && 'self-start')}
    >
      {cover && (
        <div className="relative aspect-[16/9] overflow-hidden rounded-[9px] bg-card-2">
          <img
            src={cover.thumbUrl ?? cover.url}
            alt={cover.alt}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
          <MoreImages count={(skill.images?.length ?? 0) - 1} />
        </div>
      )}
      <div className="flex flex-1 flex-col px-2 pt-3">
        <div className="flex min-h-[22px] items-center justify-between gap-2">
          <p className="flex min-w-0 items-center gap-1.5 text-[12.5px] font-medium text-muted">
            <Icon className="size-[14px] shrink-0 text-accent" strokeWidth={2.2} aria-hidden />
            <span className="truncate">
              {label}
              {skill.language && ` · ${skill.language}`}
            </span>
          </p>
          {skill.adminChoice && <AdminChoiceBadge variant="quiet" />}
        </div>
        <h3 className="mt-2 truncate font-serif text-[22px] font-normal leading-[25px] tracking-[-0.005em] text-fg">
          {inert ? (
            skill.name || 'your-skill'
          ) : (
            <Link to={path} className="card-link outline-none after:absolute after:inset-0 after:content-['']" title={skill.name}>
              {skill.name}
            </Link>
          )}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-[1.5] text-muted">{skill.whatItDoes}</p>
        <div className="mb-3.5 mt-auto pt-3.5">
          <div className="flex h-9 items-center gap-2 rounded-[8px] border border-line bg-inset pl-2.5 pr-1 text-[12px] text-muted">
            <SquareTerminal className="size-[15px] shrink-0" strokeWidth={1.9} aria-hidden />
            {command ? (
              <code className="min-w-0 flex-1 truncate font-mono text-fg-2">
                {command.line}
                {command.more && ' …'}
              </code>
            ) : (
              <span className="min-w-0 flex-1 truncate">Copied by hand: its page says how</span>
            )}
            {skill.command && (
              <span className="relative z-10 shrink-0">
                <CopySkillButton skill={skill} text={skill.command} label="Copy install" done="Install command copied" variant="mini" disabled={inert} />
              </span>
            )}
          </div>
        </div>
      </div>
      <div className={CARD_FOOTER}>
        <CardAuthor item={skill} inert={inert} />
        {!inert && <CardStats stats={skill.stats} kind="skill" onOpen={() => navigate(path)} />}
      </div>
    </m.article>
  )
}

/** Beside something else (a creator's pass), and in the column of a skill's page. */
const NARROW_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(250px,100%),1fr))] gap-x-3.5 gap-y-4'

/** Cards in a row are as tall as the tallest, except that a picture on one leaves no gap in those without. */
export function SkillGrid({ skills, narrow = false }: { skills: readonly Skill[]; narrow?: boolean }) {
  const pictured = skills.some((skill) => coverOf(skill.images))
  return (
    <div className={narrow ? NARROW_GRID : SKILL_GRID}>
      {skills.map((skill, i) => (
        <SkillCard key={skill.id} skill={skill} index={i} short={pictured && !coverOf(skill.images)} />
      ))}
    </div>
  )
}
