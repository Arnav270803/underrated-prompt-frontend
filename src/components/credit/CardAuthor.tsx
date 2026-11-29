import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { authorsShort, creditSentence } from '@/contract/credit'
import type { Prompt, Skill } from '@/lib/api/types'
import { cn } from '@/lib/cn'

const STYLE = 'truncate text-[12.5px] text-muted'

/**
 * On a card: who made it. The creator who posted it, with a link to their page; or, where somebody else made it, that
 * person, with a link to wherever they are (the arrow says it leads off the site). `inert`: in a preview.
 */
export function CardAuthor({ item: { author, credit }, inert = false }: { item: Pick<Prompt | Skill, 'author' | 'credit'>; inert?: boolean }) {
  if (credit) {
    const label = authorsShort(credit.authors)
    const url = credit.authors[0]?.url
    const title = `${creditSentence(credit)}. Posted by @${author.handle}`
    if (inert || !url)
      return (
        <span title={title} className={cn(STYLE, !inert && 'relative z-10')}>
          {label}
        </span>
      )
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        title={title}
        className={cn(STYLE, 'relative z-10 inline-flex min-w-0 items-center gap-0.5 transition-colors hover:text-fg')}
      >
        <span className="truncate">{label}</span>
        <ArrowUpRight className="size-3 shrink-0" aria-hidden />
      </a>
    )
  }
  if (inert) return <span className={STYLE}>@{author.handle}</span>
  return (
    <Link to={`/u/${author.handle}`} className={cn(STYLE, 'relative z-10 transition-colors hover:text-fg')}>
      @{author.handle}
    </Link>
  )
}
