import { MARK } from '@/components/brand/mark'
import { cn } from '@/lib/cn'

/** The "uP" mark on its orange tile. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn('shrink-0', className)} aria-hidden>
      <rect width="40" height="40" rx={MARK.radius} fill={MARK.tile} />
      <path d={MARK.glyph} fill={MARK.ink} />
    </svg>
  )
}

/** The name beside the mark, as on the home page: the serif, with "Prompts" in orange italic. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('font-serif text-[25px] font-normal leading-[0.98] tracking-[-0.01em] text-fg', className)}>
      Underrated
      <br />
      <span className="italic text-accent">Prompts</span>
    </span>
  )
}
