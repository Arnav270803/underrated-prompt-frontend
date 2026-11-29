/** Admin choice: what the site's admin picked. The badge everyone sees on it, and the chip that shows only those. */
import { Award } from 'lucide-react'
import { cn } from '@/lib/cn'

/** `overlay`: on a picture, whatever is in it. `page`: beside the other badges on something's own page. */
export function AdminChoiceBadge({ variant = 'card' }: { variant?: 'card' | 'overlay' | 'page' }) {
  return (
    <span
      title="Picked by the admin"
      className={cn(
        'inline-flex shrink-0 items-center whitespace-nowrap rounded-full font-semibold',
        variant === 'page' ? 'gap-1.5 px-2.5 py-1 text-[12.5px]' : 'gap-1 px-2 py-[3px] text-[11.5px] leading-4',
        variant === 'overlay' ? 'bg-ink/85 text-fg backdrop-blur-sm' : 'bg-accent/15 text-accent',
      )}
    >
      <Award className={cn(variant === 'page' ? 'size-3.5' : 'size-[13px]', 'text-accent')} strokeWidth={2.2} aria-hidden />
      Admin choice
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
      className={cn(
        'flex h-[31px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-[12px] text-[13px] font-medium transition-colors duration-150',
        pressed ? 'border-accent bg-accent/[0.12] text-fg' : 'border-line bg-card text-fg-2 hover:border-line-2 hover:text-fg',
        className,
      )}
    >
      <Award className="size-[14px] text-accent" strokeWidth={2.2} aria-hidden />
      Admin choice
    </button>
  )
}
