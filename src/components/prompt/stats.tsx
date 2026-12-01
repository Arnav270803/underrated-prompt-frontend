import { ChartNoAxesColumn, Eye, UserCheck, type LucideIcon } from 'lucide-react'
import type { PromptStats } from '@/lib/api/types'
import { cn } from '@/lib/cn'
import { formatCompact, formatNumber } from '@/lib/format'
import { useShowStats } from '@/lib/hooks/local'

type ItemStats = Pick<PromptStats, 'impressions' | 'used'>

/** The two numbers every published item has. */
const METRICS: ReadonlyArray<{ key: keyof ItemStats; label: string; icon: LucideIcon }> = [
  { key: 'impressions', label: 'Impressions', icon: Eye },
  { key: 'used', label: 'People used', icon: UserCheck },
]

/** Both numbers, small, under a card. `onOpen`: what a click on the card does (they lie above its link, for the tooltips). */
export function CardStats({ stats, onOpen }: { stats: ItemStats; onOpen: () => void }) {
  return (
    <dl onClick={onOpen} className="relative z-10 flex w-fit cursor-pointer items-center gap-[14px] text-[12px] leading-4 tabular-nums text-muted">
      {METRICS.map(({ key, label, icon: Icon }) => (
        <div key={key} title={`${label}: ${formatNumber(stats[key])}`} className="flex items-center gap-[5px]">
          <dt>
            <Icon className="size-[14px]" strokeWidth={2} aria-hidden />
            <span className="sr-only">{label}</span>
          </dt>
          <dd>{formatCompact(stats[key])}</dd>
        </div>
      ))}
    </dl>
  )
}

/** On an item's own page, in its rail: the same two, spelled out, and whatever else it has (`more`). */
export function PageStats({ stats, more = [] }: { stats: ItemStats; more?: ReadonlyArray<{ label: string; value: number }> }) {
  const shown = [...METRICS.map(({ key, label }) => ({ label, value: stats[key] })), ...more]
  return (
    <dl className="flex flex-wrap items-baseline gap-x-[18px] py-1.5 sm:gap-x-[30px] sm:py-0">
      {shown.map(({ label, value }) => (
        <div key={label} title={`${label}: ${formatNumber(value)}`} className="flex items-baseline gap-1.5 sm:gap-2">
          <dt className="order-last whitespace-nowrap text-[13px] text-muted">{label}</dt>
          <dd className="font-serif text-[26px] leading-[1.15] tracking-[-0.01em] text-fg sm:text-[30px]">{formatCompact(value)}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Turns the numbers on cards on and off, on every page. Cards are clean until someone asks. */
export function StatsToggle({ className }: { className?: string }) {
  const { shown, toggle } = useShowStats()
  return (
    <button
      type="button"
      aria-label="Show stats"
      aria-pressed={shown}
      title="Show impressions and people used on each card"
      onClick={toggle}
      className={cn(
        'flex h-[31px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-[10px] text-[13px] font-medium transition-colors duration-150',
        shown ? 'border-accent bg-accent/[0.12] text-fg' : 'border-line bg-card text-fg-2 hover:border-line-2 hover:text-fg',
        className,
      )}
    >
      <ChartNoAxesColumn className={cn('size-[14px]', shown ? 'text-accent' : 'text-muted')} strokeWidth={2.6} aria-hidden />
      <span className="max-sm:hidden xl:hidden">Stats</span>
      <span className="max-xl:hidden">{shown ? 'Stats on' : 'Show stats'}</span>
    </button>
  )
}
