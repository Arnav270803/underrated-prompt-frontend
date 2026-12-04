import { Images } from 'lucide-react'
import { cn } from '@/lib/cn'

/** In the corner of a card's picture: how many more there are on its page. */
export function MoreImages({ count, className = 'right-2.5 top-2.5' }: { count: number; className?: string }) {
  if (count <= 0) return null
  return (
    <span className={cn('pointer-events-none absolute inline-flex items-center gap-1 rounded-full bg-ink/75 px-2 py-[3px] text-[11.5px] font-semibold leading-4 tabular-nums text-fg backdrop-blur-md', className)}>
      <Images className="size-[13px] text-accent" strokeWidth={2.4} aria-hidden />+{count}
      <span className="sr-only"> more {count === 1 ? 'image' : 'images'}</span>
    </span>
  )
}
