/**
 * What a prompt's page and a skill's page are put together from: type, space and thin rules, no boxes. The serif is for the
 * title, the section headings and the numbers.
 */
import { Award, type LucideIcon } from 'lucide-react'
import type { ReactNode, RefObject } from 'react'
import { Link } from 'react-router'
import type { PromptType } from '@/lib/api/types'
import { TYPE_BY_ID } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { formatDate, timeAgo } from '@/lib/format'
import { tiedDashes, type TitleSize, titleSize } from '@/lib/titles'
import { BESIDE } from './column'

/* ---------------------------------------------------------------- the masthead */

/** (On a touch screen there is more of it to hit than there is to see.) */
const TAG = "relative inline-flex min-h-6 items-center gap-[5px] transition-colors sm:gap-[7px] pointer-coarse:after:absolute pointer-coarse:after:-inset-x-1 pointer-coarse:after:-inset-y-[9px] pointer-coarse:after:content-['']"

/** A word above the title that leads to more of its kind. */
export function Tag({ to, title, icon: Icon, children }: { to: string; title: string; icon?: LucideIcon; children: ReactNode }) {
  return (
    <Link to={to} title={title} className={cn(TAG, Icon ? 'font-semibold text-accent hover:text-accent-2' : 'font-medium text-fg-2 hover:text-fg')}>
      {Icon && <Icon className="size-3.5" strokeWidth={2.2} aria-hidden />}
      {children}
    </Link>
  )
}

/** The line above the title: what kind it is, whether the admin picked it, whatever else there is to say, and since when. */
export function Kicker({
  type,
  typeTo,
  choiceTo,
  children,
  verb,
  date,
}: {
  type: PromptType
  typeTo: string
  /** Where the admin's picks are, if this is one. */
  choiceTo?: string
  children?: ReactNode
  verb: string
  date: string
}) {
  const { long, icon } = TYPE_BY_ID[type]
  return (
    <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 border-b border-line pb-[9px] text-[12.5px] sm:mt-3.5 sm:justify-start sm:gap-x-[22px] sm:gap-y-1 sm:pb-[13px] sm:text-[13px]">
      {/* (On a phone the date starts the next line, if there is no room for it beside all of these.) */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 sm:contents">
        <Tag to={typeTo} title="More of this kind" icon={icon}>
          {long}
        </Tag>
        {choiceTo && (
          <Tag to={choiceTo} title="Everything the admin picked" icon={Award}>
            Admin choice
          </Tag>
        )}
        {children}
      </div>
      <p className="min-h-6 content-center text-muted sm:ml-auto">
        {verb}{' '}
        <time dateTime={date} title={formatDate(date)}>
          {timeAgo(date)}
        </time>
      </p>
    </div>
  )
}

/** Sizes by how long it is (src/lib/titles.ts). Its line's height is the same whichever font it is set in. */
export const TITLE_SIZES: Record<TitleSize, string> = {
  xl: 'mt-6 text-[64px] leading-[0.98] tracking-[-0.022em] sm:mt-9 sm:text-[96px] lg:text-[112px]',
  lg: 'mt-5 text-[44px] leading-[1.02] tracking-[-0.018em] text-balance sm:mt-8 sm:text-[62px] lg:text-[78px]',
  md: 'mt-5 text-[38px] leading-[1.04] tracking-[-0.015em] text-balance sm:mt-8 sm:text-[50px] lg:text-[60px]',
  sm: 'mt-5 text-[32px] leading-[1.08] tracking-[-0.012em] text-balance sm:mt-8 sm:text-[42px] lg:text-[48px]',
}
/** What it says under the title sits closer to a short one, which has nothing below its line. */
const DECK_GAP: Record<TitleSize, string> = { xl: 'mt-3 sm:mt-4', lg: 'mt-3.5 sm:mt-5', md: 'mt-3.5 sm:mt-5', sm: 'mt-3.5 sm:mt-5' }

/** The title, what it does, and (`tag`) the provenance tag beside that. */
export function Masthead({ title, deck, tag }: { title: string; deck: string; tag?: ReactNode }) {
  const size = titleSize(title)
  return (
    <div className={tag ? BESIDE : undefined}>
      <h1 className={cn('break-words font-serif font-normal text-fg min-[860px]:col-span-2', TITLE_SIZES[size])}>{tiedDashes(title)}</h1>
      <p className={cn('max-w-[35em] break-words text-[17px] leading-normal text-pretty text-fg-2 sm:text-[20px]', DECK_GAP[size])}>{deck}</p>
      {tag}
    </div>
  )
}

/* ---------------------------------------------------------------- the numbers, and what to do with it */

/** Between two thin rules: the numbers on the left, the actions on the right. On phones one under the other, if there are many. */
export function Rail({ stats, children, many }: { stats: ReactNode; children: ReactNode; many?: boolean }) {
  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-y border-line py-1 sm:mt-[30px] sm:gap-y-2 sm:py-3">
      {stats}
      <div className={cn('flex items-center gap-5 sm:gap-6', many && 'max-sm:w-full max-sm:justify-between max-sm:gap-2')}>{children}</div>
    </div>
  )
}

const TONES = {
  plain: 'font-semibold text-fg hover:text-accent',
  /** Done: it was saved. */
  on: 'font-semibold text-accent hover:text-accent-2',
  /** Rarely needed. */
  quiet: 'font-medium text-muted hover:text-fg',
  delete: 'font-medium text-muted hover:text-danger-2',
  /** A colour of its own. */
  bare: 'font-semibold',
}

/** An action in the rail: a sign and a word, nothing around them. */
export const railAction = (tone: keyof typeof TONES = 'plain') =>
  `inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-md text-[14px] transition-colors sm:min-h-10 ${TONES[tone]}`

/* ---------------------------------------------------------------- the sections */

/**
 * A section: a serif heading with what can be done with it beside it, and its content. `stuck`: the heading comes along under
 * the top bar, while a long text is open.
 */
export function Part({
  id,
  title,
  note,
  action,
  children,
  box,
  stuck,
  first,
  className,
}: {
  id: string
  title: string
  /** Small, beside the heading. */
  note?: ReactNode
  action?: ReactNode
  children: ReactNode
  box?: RefObject<HTMLElement | null>
  stuck?: boolean
  /** Straight under the rail. */
  first?: boolean
  className?: string
}) {
  return (
    <section ref={box} aria-labelledby={id} className={cn('scroll-mt-[122px] lg:scroll-mt-[82px]', first ? 'mt-6 sm:mt-[34px]' : 'mt-8 sm:mt-11', className)}>
      <div className={cn('flex min-h-11 items-center justify-between gap-4', stuck && 'bg-ink lg:sticky lg:top-[66px] lg:z-10 lg:py-2')}>
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <h2 id={id} className="font-serif text-[30px] font-normal leading-[1.15] tracking-[-0.01em] text-fg max-[359px]:text-[26px] sm:text-[34px]">
            {title}
          </h2>
          {note && <p className="whitespace-nowrap text-[13px] tabular-nums text-faint">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}
