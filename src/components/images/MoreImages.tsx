import { Images } from 'lucide-react'

/** In the corner of a card's picture: how many more there are on its page. */
export function MoreImages({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span className="pointer-events-none absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-black/65 px-1.5 py-0.5 text-[12px] font-bold tabular-nums text-white backdrop-blur-sm">
      <Images className="size-[13px] text-accent" strokeWidth={2.4} aria-hidden />+{count}
      <span className="sr-only"> more {count === 1 ? 'image' : 'images'}</span>
    </span>
  )
}
