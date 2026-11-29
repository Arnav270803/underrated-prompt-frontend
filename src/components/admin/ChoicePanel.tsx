import { Award, CloudOff, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { AdminChoiceBadge } from '@/components/choice/AdminChoice'
import { Button } from '@/components/ui/Button'
import { inputClass } from '@/components/ui/Field'
import { EmptyState, Skeleton } from '@/components/ui/misc'
import { creditSentence } from '@/contract/credit'
import type { CurationItem, ItemKind } from '@/lib/api/types'
import { TYPE_BY_ID } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { useCuration } from '@/lib/hooks/queries'
import { promptPath } from '@/lib/prompt-utils'
import { skillPath } from '@/lib/skills'
import { AdminChoiceButton, EditCreditButton, RemoveSkillButton } from './curation'
import { RemovePromptButton } from './moderation'

type Shown = ItemKind | 'all'

/**
 * Everything that is an Admin choice or has a credit; the search finds anything else that is published, to make it
 * one.
 */
export function ChoicePanel() {
  const [typed, setTyped] = useState('')
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<Shown>('all')
  const { data, isPending, isError, isPlaceholderData, refetch } = useCuration(query)

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(typed.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [typed])

  const items = (data ?? []).filter((item) => kind === 'all' || item.kind === kind)
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 basis-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[17px] -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            maxLength={100}
            placeholder="Find anything published, by its title or ID"
            aria-label="Find anything published, by its title or ID"
            className={cn(inputClass, 'h-11 pl-10')}
          />
        </div>
        <div role="group" aria-label="Show" className="flex rounded-full border border-line-2 p-1">
          {(
            [
              ['all', 'All'],
              ['prompt', 'Prompts'],
              ['skill', 'Skills'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={kind === id}
              onClick={() => setKind(id)}
              className={cn('h-8 rounded-full px-3.5 text-[13px] font-semibold transition-colors', kind === id ? 'bg-pill text-fg' : 'text-muted hover:text-fg')}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {isPending ? (
        <Skeleton className="h-60 rounded-2xl" />
      ) : isError ? (
        <EmptyState
          icon={CloudOff}
          title="Couldn't load the list"
          action={
            <Button variant="secondary" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        >
          Check your connection and try again.
        </EmptyState>
      ) : items.length === 0 ? (
        <EmptyState icon={Award} title={query ? `Nothing published matches “${query}”` : 'No Admin choice yet'}>
          {query ? 'Try part of a title, or its ID (the last 10 characters of its address).' : 'Search for something above and make it one.'}
        </EmptyState>
      ) : (
        <>
          <p role="status" className="px-1 pb-3 text-[13px] text-muted">
            {items.length} {query ? 'found' : 'picked or credited'}
          </p>
          <ul className={cn('space-y-3 transition-opacity', isPlaceholderData && 'opacity-60')}>
            {items.map((item) => (
              <Row key={item.id} item={item} />
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function Row({ item }: { item: CurationItem }) {
  const { kind, id, title, type, author, adminChoice, credit } = item
  const Icon = TYPE_BY_ID[type].icon
  return (
    <li className="rounded-2xl border border-line bg-card p-4 sm:flex sm:items-center sm:gap-5 sm:px-5">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Icon className="size-3.5 text-accent" aria-hidden />
            {TYPE_BY_ID[type].label} {kind}
          </span>
          {adminChoice && <AdminChoiceBadge />}
        </p>
        <Link
          to={kind === 'prompt' ? promptPath(item) : skillPath(item)}
          target="_blank"
          className="mt-1 block truncate text-[15.5px] font-semibold hover:underline"
        >
          {title}
        </Link>
        <p className="mt-0.5 break-words text-[13px] leading-snug text-muted">{credit ? creditSentence(credit) : `By @${author.handle}, no credit`}</p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2 max-sm:mt-3">
        <AdminChoiceButton item={{ kind, id, title }} on={adminChoice} size="sm" />
        <EditCreditButton item={{ kind, id, title }} credit={credit} size="sm" />
        {kind === 'prompt' ? (
          <RemovePromptButton promptId={id} title={title} size="sm" />
        ) : (
          <RemoveSkillButton skillId={id} name={title} size="sm" />
        )}
      </div>
    </li>
  )
}
