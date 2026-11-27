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

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('text-[21px] font-bold leading-[1.06] tracking-[-0.015em] text-fg', className)}>
      Underrated
      <br />
      Prompts
    </span>
  )
}
