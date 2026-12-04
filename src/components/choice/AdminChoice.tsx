/** Admin choice: what the site's admin picked. The badge everyone sees on it, and the chip that shows only those. */
import { Award } from 'lucide-react'
import { CHIP, CHIP_OFF, CHIP_ON } from '@/components/feed/chips'
import { cn } from '@/lib/cn'

const BADGES = {
  card: 'gap-1 rounded-full bg-accent/15 px-2 py-[3px] text-[11.5px] font-semibold leading-4 text-accent',
  /** On a card's picture, whatever is in it: the sign alone in dark glass, like the round buttons beside it. */
  overlay: 'size-[26px] justify-center rounded-full bg-ink/75 backdrop-blur-md',
  /** On a card without a picture: the sign and a quiet word, nothing around them. */
  quiet: 'gap-1 text-[12px] font-medium leading-4 text-muted',
  /** Beside the other badges on something's own page. */
  page: 'gap-1.5 rounded-full bg-accent/15 px-2.5 py-1 text-[12.5px] font-semibold text-accent',
}

export function AdminChoiceBadge({ variant = 'card' }: { variant?: keyof typeof BADGES }) {
  const alone = variant === 'overlay'
  return (
    <span title={alone ? 'Admin choice: picked by the admin' : 'Picked by the admin'} className={cn('inline-flex shrink-0 items-center whitespace-nowrap', BADGES[variant])}>
      <Award className={cn(variant === 'page' ? 'size-3.5' : alone ? 'size-[14px]' : 'size-[13px]', 'text-accent')} strokeWidth={2.2} aria-hidden />
      <span className={alone ? 'sr-only' : undefined}>Admin choice</span>
    </span>
  )
}

/** In a row of filters, before the types: it goes together with any of them. */
export function AdminChoiceChip({ pressed, onToggle, className }: { pressed: boolean; onToggle: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      title={pressed ? 'Show everything again' : 'Show only what the admin picked'}
      onClick={onToggle}
      className={cn(CHIP, pressed ? CHIP_ON : CHIP_OFF, className)}
    >
      <Award className="size-[14px] text-accent" strokeWidth={2.2} aria-hidden />
      Admin choice
    </button>
  )
}
