import { useQueryClient } from '@tanstack/react-query'
import { m } from 'motion/react'
import { Link, useNavigate } from 'react-router'
import { AdminChoiceBadge } from '@/components/choice/AdminChoice'
import { CardAuthor } from '@/components/credit/CardAuthor'
import { MoreImages } from '@/components/images/MoreImages'
import type { Prompt } from '@/lib/api/types'
import { TYPE_BY_ID } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { qk } from '@/lib/hooks/keys'
import { moreThanOnCard } from '@/lib/images'
import { useImpression } from '@/lib/impressions'
import { getPreview, promptPath } from '@/lib/prompt-utils'
import { BookmarkButton, CopyPromptButton } from './actions'
import { CARD, CARD_FOOTER, CARD_MEDIA, CARD_TITLE, GRID, NARROW_GRID } from './PromptGridSkeleton'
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
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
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

/**
 * The picture (or the words of a text panel) with, along its top, the rank and the badge on the left and the two round
 * buttons on the right; how many more pictures there are, at the bottom. A text panel starts under that row.
 */
function Media({ prompt, rank, inert, onActivate }: { prompt: Prompt; rank?: number; inert: boolean; onActivate?: () => void }) {
  const { kind } = getPreview(prompt)
  const pictured = kind === 'image' || kind === 'beforeAfter'
  return (
    <div className={cn(CARD_MEDIA, kind === 'beforeAfter' && !inert && 'z-10')}>
      <div className={cn('h-full', !pictured && 'pt-11')}>
        <CardMedia prompt={prompt} onActivate={onActivate} />
      </div>
      {(rank !== undefined || prompt.adminChoice) && (
        <span className="pointer-events-none absolute left-2 top-2 flex items-center gap-1.5">
          {rank !== undefined && (
            <span
              className={cn(
                'rounded-full bg-ink/75 px-2 py-[3px] text-[11.5px] font-semibold leading-4 tabular-nums backdrop-blur-md',
                rank <= 3 ? 'text-accent' : 'text-fg',
              )}
            >
              #{rank}
            </span>
          )}
          {prompt.adminChoice && <AdminChoiceBadge variant="overlay" />}
        </span>
      )}
      <MoreImages count={moreThanOnCard(prompt)} className="bottom-2 right-2" />
      <div className="absolute right-2 top-2 z-20 flex items-center gap-1.5">
        <CopyPromptButton prompt={prompt} disabled={inert} />
        <BookmarkButton prompt={prompt} disabled={inert} />
      </div>
    </div>
  )
}

interface PromptCardProps {
  prompt: Prompt
  rank?: number
  /** Live preview in the share form: nothing is clickable. */
  inert?: boolean
  index?: number
}

/**
 * A prompt in a grid, quietly: its picture with the two round buttons on it, its title, and under a thin line who made it on
 * the left and its numbers, small, on the right.
 */
export function PromptCard({ prompt, rank, inert = false, index = 0 }: PromptCardProps) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  // A preview (the share form, the review queue) isn't a published prompt's card: nothing is counted.
  const ref = useImpression<HTMLElement>(inert ? null : prompt.id)
  const path = promptPath(prompt)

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
      className={CARD}
    >
      <Media prompt={prompt} rank={rank} inert={inert} onActivate={inert ? undefined : () => navigate(path)} />

      <h3 className={CARD_TITLE}>
        {inert ? (
          prompt.title || 'Your prompt title'
        ) : (
          <Link to={path} className="card-link outline-none after:absolute after:inset-0 after:content-['']" title={prompt.title}>
            {prompt.title}
          </Link>
        )}
      </h3>
      <div className={CARD_FOOTER}>
        <CardAuthor item={prompt} inert={inert} />
        {!inert && <CardStats stats={prompt.stats} kind="prompt" onOpen={() => navigate(path)} />}
      </div>
      <span className="sr-only">{TYPE_BY_ID[prompt.type].long}</span>
    </m.article>
  )
}

export function PromptGrid({ prompts, ranked = false, narrow = false }: { prompts: Prompt[]; ranked?: boolean; narrow?: boolean }) {
  return (
    <div className={narrow ? NARROW_GRID : GRID}>
      {prompts.map((prompt, i) => (
        <PromptCard key={prompt.id} prompt={prompt} index={i} rank={ranked ? i + 1 : undefined} />
      ))}
    </div>
  )
}
