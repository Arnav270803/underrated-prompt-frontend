import { SquareTerminal } from 'lucide-react'
import { m } from 'motion/react'
import { Link, useNavigate } from 'react-router'
import { AdminChoiceBadge } from '@/components/choice/AdminChoice'
import { CardAuthor } from '@/components/credit/CardAuthor'
import { MoreImages } from '@/components/images/MoreImages'
import { CardStats } from '@/components/prompt/stats'
import type { Skill } from '@/lib/api/types'
import { TYPE_BY_ID } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { useShowStats } from '@/lib/hooks/local'
import { coverOf } from '@/lib/images'
import { useImpression } from '@/lib/impressions'
import { firstLine, skillPath } from '@/lib/skills'
import { CopySkillButton } from './actions'

const preloadSkillPage = () => void import('@/pages/SkillPage')

interface SkillCardProps {
  skill: Skill
  index?: number
  /** In a preview (the share form, the review queue): nothing is clickable, and nothing is counted. */
  inert?: boolean
  /** Beside cards that have a picture: no taller than it would be without them. */
  short?: boolean
}

/** A skill in a grid: what it made (if there is a picture of it), what it's called, what it does, what installs it. */
export function SkillCard({ skill, index = 0, inert = false, short = false }: SkillCardProps) {
  const navigate = useNavigate()
  const { shown: statsShown } = useShowStats()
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
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-[10px] border border-line bg-card transition-colors duration-200 hover:border-line-3 has-[a.card-link:focus-visible]:ring-2 has-[a.card-link:focus-visible]:ring-accent',
        short && 'self-start',
      )}
    >
      {cover && (
        <div className="relative aspect-[16/9] overflow-hidden border-b border-line bg-card-2">
          <img
            src={cover.thumbUrl ?? cover.url}
            alt={cover.alt}
            loading="lazy"
            decoding="async"
            draggable={false}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
          />
          <MoreImages count={(skill.images?.length ?? 0) - 1} />
        </div>
      )}
      <div className="flex flex-1 flex-col px-[16px] pt-[14px]">
        <div className="flex min-h-[22px] items-center justify-between gap-2">
          <p className="flex min-w-0 items-center gap-1.5 text-[12.5px] font-medium text-muted">
            <Icon className="size-[14px] shrink-0 text-accent" strokeWidth={2.2} aria-hidden />
            <span className="truncate">
              {label}
              {skill.language && ` · ${skill.language}`}
            </span>
          </p>
          {skill.adminChoice && <AdminChoiceBadge />}
        </div>
        <h3 className="mt-3 truncate text-[17px] font-semibold leading-6 tracking-[-0.01em] text-fg">
          {inert ? (
            skill.name || 'your-skill'
          ) : (
            <Link to={path} className="card-link outline-none after:absolute after:inset-0 after:content-['']" title={skill.name}>
              {skill.name}
            </Link>
          )}
        </h3>
        <p className="mb-4 mt-1 line-clamp-3 text-[13.5px] leading-[1.5] text-fg-2">{skill.whatItDoes}</p>
        <p className="mt-auto flex h-9 items-center gap-2 rounded-[8px] border border-line bg-inset px-2.5 text-[12px] text-muted">
          <SquareTerminal className="size-[15px] shrink-0" strokeWidth={1.9} aria-hidden />
          {command ? (
            <code className="truncate font-mono text-fg-2">
              {command.line}
              {command.more && ' …'}
            </code>
          ) : (
            'Copied by hand: its page says how'
          )}
        </p>
      </div>
      <div className="flex flex-col gap-[9px] px-[16px] pb-[11px] pt-[11px]">
        <div className="flex min-h-[30px] items-center justify-between gap-2">
          <CardAuthor item={skill} inert={inert} />
          <div className="relative z-10 shrink-0">
            {skill.command ? (
              <CopySkillButton skill={skill} text={skill.command} label="Copy install" done="Install command copied" disabled={inert} />
            ) : inert ? (
              <span className={HOW_TO}>How to install</span>
            ) : (
              <Link to={path} className={cn(HOW_TO, 'transition-colors hover:bg-pill-2')}>
                How to install
              </Link>
            )}
          </div>
        </div>
        {statsShown && !inert && <CardStats stats={skill.stats} onOpen={() => navigate(path)} />}
      </div>
    </m.article>
  )
}

const HOW_TO = 'inline-flex h-[29px] min-w-[104px] items-center justify-center rounded-full bg-pill px-[11px] text-[11.75px] font-semibold text-fg'

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(290px,100%),1fr))] gap-x-[11px] gap-y-[15px]'
/** Beside something else (a creator's pass), and in the column of a skill's page. */
const NARROW_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(250px,100%),1fr))] gap-x-[11px] gap-y-[15px]'

/** Cards in a row are as tall as the tallest, except that a picture on one leaves no gap in those without. */
export function SkillGrid({ skills, narrow = false }: { skills: readonly Skill[]; narrow?: boolean }) {
  const pictured = skills.some((skill) => coverOf(skill.images))
  return (
    <div className={narrow ? NARROW_GRID : GRID}>
      {skills.map((skill, i) => (
        <SkillCard key={skill.id} skill={skill} index={i} short={pictured && !coverOf(skill.images)} />
      ))}
    </div>
  )
}

export function SkillGridSkeleton({ count = 9 }: { count?: number }) {
  return (
    <div className={GRID} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-[10px] border border-line bg-card px-[16px] py-[14px]">
          <div className="h-4 w-24 animate-pulse rounded bg-white/[0.05]" />
          <div className="mt-4 h-5 w-3/5 animate-pulse rounded bg-white/[0.06]" />
          <div className="mt-3 h-3.5 w-full animate-pulse rounded bg-white/[0.05]" />
          <div className="mt-2 h-3.5 w-2/3 animate-pulse rounded bg-white/[0.05]" />
          <div className="mt-5 h-9 w-full animate-pulse rounded-[8px] bg-white/[0.04]" />
          <div className="mt-3 flex items-center justify-between">
            <div className="h-3 w-20 animate-pulse rounded bg-white/[0.05]" />
            <div className="h-[29px] w-[108px] animate-pulse rounded-full bg-white/[0.05]" />
          </div>
        </div>
      ))}
    </div>
  )
}
