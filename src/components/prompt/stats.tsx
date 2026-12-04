import { Copy, Eye, Heart, UserCheck, type LucideIcon } from 'lucide-react'
import type { PromptStats } from '@/lib/api/types'
import { cn } from '@/lib/cn'
import { formatCompact, formatNumber } from '@/lib/format'

/** One number: what it counts, and its sign. */
export interface Metric {
  key: keyof PromptStats
  label: string
  icon: LucideIcon
}

const IMPRESSIONS: Metric = { key: 'impressions', label: 'Impressions', icon: Eye }
const LIKES: Metric = { key: 'likes', label: 'Likes', icon: Heart }
const COPIES: Metric = { key: 'copies', label: 'Copies', icon: Copy }
const USED: Metric = { key: 'used', label: 'People used', icon: UserCheck }

/** Under a card: a prompt's impressions, likes and copies; a skill has no likes or copies, so its impressions and people used. */
export const CARD_METRICS = {
  prompt: [IMPRESSIONS, LIKES, COPIES],
  skill: [IMPRESSIONS, USED],
} as const satisfies Record<string, readonly Metric[]>

/** On an item's own page: a prompt's likes are on its Like button. */
export const PAGE_METRICS = {
  prompt: [IMPRESSIONS, USED, COPIES],
  skill: [IMPRESSIONS, USED],
} as const satisfies Record<string, readonly Metric[]>

type Counted = Partial<Record<keyof PromptStats, number>>

/** What a number says in full, for its tooltip: "Impressions: 1,234". */
export const statTitle = (label: string, value: number) => `${label}: ${formatNumber(value)}`

const SIZES = {
  card: { row: 'gap-[11px] text-[12px] leading-4', icon: 'size-[13px]' },
  page: { row: 'gap-[18px] text-[13px] leading-5', icon: 'size-[15px]' },
}

/**
 * Small signs with small numbers, nothing else: 1.2k beside an eye. A screen reader hears what each one is ("Impressions
 * 1.2k"); a pointer that rests on one sees all of it ("Impressions: 1,234").
 */
export function StatRow({
  stats,
  metrics,
  size = 'card',
  className,
}: {
  stats: Counted
  metrics: readonly Metric[]
  size?: keyof typeof SIZES
  className?: string
}) {
  return (
    <dl className={cn('flex items-center tabular-nums text-muted', SIZES[size].row, className)}>
      {metrics.map(({ key, label, icon: Icon }) => {
        const value = stats[key] ?? 0
        return (
          <div key={key} title={statTitle(label, value)} className="flex items-center gap-[5px]">
            <dt>
              <Icon className={SIZES[size].icon} strokeWidth={1.9} aria-hidden />
              <span className="sr-only">{label}</span>
            </dt>
            <dd>{formatCompact(value)}</dd>
          </div>
        )
      })}
    </dl>
  )
}

/** At the right of a card's footer. `onOpen`: what a click on them does (they lie above the card's link, for the tooltips). */
export function CardStats({ stats, kind, onOpen }: { stats: Counted; kind: keyof typeof CARD_METRICS; onOpen?: () => void }) {
  return (
    <div onClick={onOpen} className={cn('relative z-10 shrink-0', onOpen && 'cursor-pointer')}>
      <StatRow stats={stats} metrics={CARD_METRICS[kind]} />
    </div>
  )
}

/** On an item's own page, as quiet as on its card: in the rail, or (phones) under what is copied. */
export function PageStats({ stats, kind, className }: { stats: Counted; kind: keyof typeof PAGE_METRICS; className?: string }) {
  return <StatRow stats={stats} metrics={PAGE_METRICS[kind]} size="page" className={className} />
}
