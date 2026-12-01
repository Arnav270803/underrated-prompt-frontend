import { useQueryClient } from '@tanstack/react-query'
import { m } from 'motion/react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { AdminChoiceBadge } from '@/components/choice/AdminChoice'
import { CardAuthor } from '@/components/credit/CardAuthor'
import { MoreImages } from '@/components/images/MoreImages'
import type { Prompt } from '@/lib/api/types'
import { TYPE_BY_ID } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { qk } from '@/lib/hooks/keys'
import { useShowStats } from '@/lib/hooks/local'
import { moreThanOnCard } from '@/lib/images'
import { useImpression } from '@/lib/impressions'
import { type CardPreview, getPreview, promptPath } from '@/lib/prompt-utils'
import { BookmarkButton, CopyPromptButton } from './actions'
import { BeforeAfter, ChecklistView, CodeView, TextView } from './previews'
import { CardStats } from './stats'

const preloadPromptPage = () => import('@/pages/PromptPage')

export function CardMedia({ prompt, onActivate }: { prompt: Prompt; onActivate?: () => void }) {
  const preview = getPreview(prompt)
  switch (preview.kind) {
    case 'image':
      return (
        <img
          src={preview.image.thumbUrl ?? preview.image.url}
          alt={preview.image.alt}
          loading="lazy"
          decoding="async"
          draggable={false}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
        />
      )
    case 'beforeAfter':
      return <BeforeAfter before={preview.before} after={preview.after} onActivate={onActivate} />
    case 'code':
      return <CodeView code={preview.code} lang={preview.lang} filename={preview.filename} />
    case 'checklist':
      return <ChecklistView heading={preview.heading} items={preview.items} />
    case 'text':
      return <TextView heading={preview.heading} text={preview.text} />
  }
}

/** The row above a text panel starts where the panel does, and takes up some of its margin, so they sit close together. */
const ROW_ABOVE: Partial<Record<CardPreview['kind'], { row: string; panel: string }>> = {
  text: { row: 'px-[21px]', panel: '-mt-[12px]' },
  checklist: { row: 'px-[27px]', panel: '-mt-[11px]' },
  code: { row: 'px-[13px]', panel: '-mt-px' },
}

/**
 * The picture or text panel, with the rank and the badge. Both lie on a picture, and so does how many more there are. A
 * text panel has no room for a badge: there they get a row of their own above it.
 */
function Media({ prompt, rank, onActivate }: { prompt: Prompt; rank?: number; onActivate?: () => void }) {
  const { kind } = getPreview(prompt)
  const media = <CardMedia prompt={prompt} onActivate={onActivate} />
  const ranked = rank !== undefined && (
    <span
      className={cn(
        'rounded-md bg-black/65 px-2 py-0.5 text-[12.5px] font-bold tabular-nums backdrop-blur-sm',
        rank <= 3 ? 'text-accent' : 'text-white',
      )}
    >
      #{rank}
    </span>
  )
  const row = (className: string, badge: ReactNode) =>
    (ranked || badge) && (
      <span className={cn('pointer-events-none flex items-center gap-1.5', className)}>
        {ranked}
        {badge}
      </span>
    )

  const above = prompt.adminChoice ? ROW_ABOVE[kind] : undefined
  if (above)
    return (
      <div className="flex h-full flex-col">
        {row(cn('relative z-[1] pt-[12px]', above.row), <AdminChoiceBadge />)}
        <div className={cn('min-h-0 flex-1', above.panel)}>{media}</div>
      </div>
    )
  return (
    <>
      {media}
      {row('absolute left-2.5 top-2.5', prompt.adminChoice && <AdminChoiceBadge variant="overlay" />)}
      <MoreImages count={moreThanOnCard(prompt)} />
    </>
  )
}

interface PromptCardProps {
  prompt: Prompt
  rank?: number
  /** Live preview in the share form: nothing is clickable. */
  inert?: boolean
  index?: number
}

export function PromptCard({ prompt, rank, inert = false, index = 0 }: PromptCardProps) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { shown: statsShown } = useShowStats()
  // A preview (the share form, the review queue) isn't a published prompt's card: nothing is counted.
  const ref = useImpression<HTMLElement>(inert ? null : prompt.id)
  const path = promptPath(prompt)
  const interactiveMedia = getPreview(prompt).kind === 'beforeAfter'

  // The card already has the text, so opening it is instant. Its page has more (tips, settings, the video's link):
  // what the card has counts as out of date, so the page still reads its own file.
  const warm = () => {
    if (inert) return
    if (!queryClient.getQueryData(qk.prompt(prompt.id))) queryClient.setQueryData(qk.prompt(prompt.id), prompt, { updatedAt: 0 })
    void preloadPromptPage()
  }

  return (
    <m.article
      ref={ref}
      initial={inert ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1], delay: Math.min(index, 14) * 0.028 }}
      onPointerEnter={warm}
      onFocus={warm}
      className="group relative flex flex-col overflow-hidden rounded-[10px] border border-line bg-card transition-colors duration-200 hover:border-line-3 has-[a.card-link:focus-visible]:ring-2 has-[a.card-link:focus-visible]:ring-accent"
    >
      <div className={cn('relative aspect-[11/8] overflow-hidden bg-card-2', interactiveMedia && !inert && 'z-10')}>
        <Media prompt={prompt} rank={rank} onActivate={inert ? undefined : () => navigate(path)} />
      </div>

      <div className="flex flex-col gap-[9px] px-[14px] pb-[9px] pt-[11px]">
        <h3 className="truncate text-[15px] font-semibold leading-[21px] text-fg">
          {inert ? (
            prompt.title || 'Your prompt title'
          ) : (
            <Link to={path} className="card-link outline-none after:absolute after:inset-0 after:content-['']" title={prompt.title}>
              {prompt.title}
            </Link>
          )}
        </h3>
        <div className="flex items-center justify-between gap-2">
          <CardAuthor item={prompt} inert={inert} />
          <div className="relative z-10 flex shrink-0 items-center gap-[10px]">
            <CopyPromptButton prompt={prompt} disabled={inert} />
            <BookmarkButton prompt={prompt} disabled={inert} />
          </div>
        </div>
        {statsShown && !inert && <CardStats stats={prompt.stats} onOpen={() => navigate(path)} />}
      </div>
      <span className="sr-only">{TYPE_BY_ID[prompt.type].long}</span>
    </m.article>
  )
}

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-x-[11px] gap-y-[15px]'
/** Beside something else (a creator's pass): a little less for each card. */
export const NARROW_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(226px,1fr))] gap-x-[11px] gap-y-[15px]'

export function PromptGrid({ prompts, ranked = false, narrow = false }: { prompts: Prompt[]; ranked?: boolean; narrow?: boolean }) {
  return (
    <div className={narrow ? NARROW_GRID : GRID}>
      {prompts.map((prompt, i) => (
        <PromptCard key={prompt.id} prompt={prompt} index={i} rank={ranked ? i + 1 : undefined} />
      ))}
    </div>
  )
}

export function PromptGridSkeleton({ count = 10, narrow = false }: { count?: number; narrow?: boolean }) {
  const { shown: statsShown } = useShowStats()
  return (
    <div className={narrow ? NARROW_GRID : GRID} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-[10px] border border-line bg-card">
          <div className="aspect-[11/8] animate-pulse bg-white/[0.04]" />
          <div className="space-y-3 px-[14px] py-3">
            <div className="h-4 w-3/4 animate-pulse rounded bg-white/[0.06]" />
            <div className="flex items-center justify-between">
              <div className="h-3 w-20 animate-pulse rounded bg-white/[0.05]" />
              <div className="h-[29px] w-[108px] animate-pulse rounded-full bg-white/[0.05]" />
            </div>
            {statsShown && <div className="h-3 w-24 animate-pulse rounded bg-white/[0.05]" />}
          </div>
        </div>
      ))}
    </div>
  )
}
