import { Users } from 'lucide-react'
import { m, useReducedMotion, useSpring, useTransform } from 'motion/react'
import { useEffect } from 'react'
import { cn } from '@/lib/cn'
import { formatNumber } from '@/lib/format'
import { useSiteStats } from '@/lib/hooks/queries'

function AnimatedNumber({ value }: { value: number }) {
  const reduce = useReducedMotion()
  const spring = useSpring(value, { stiffness: 70, damping: 18, mass: 0.8 })
  const text = useTransform(spring, (v) => formatNumber(Math.round(v)))
  useEffect(() => {
    spring.set(value)
  }, [spring, value])
  if (reduce) return <span>{formatNumber(value)}</span>
  return <m.span>{text}</m.span>
}

/**
 * "● 24 live | 41,928 visitors", small and quiet: in the top bar, or (phones) under the home page's name. See
 * ARCHITECTURE.md §4.6 for how both are counted.
 */
export function LiveCounters({ className }: { className?: string }) {
  const { data } = useSiteStats()
  // You are on the site, so never show fewer than 1 live visitor.
  const live = Math.max(1, data?.live ?? 0)

  return (
    <div className={cn('flex items-center gap-3 whitespace-nowrap text-[13px] font-medium tabular-nums text-muted', className)}>
      <span className="flex items-center gap-2" title="People on the site in the last 2 minutes">
        <span className="relative flex size-[7px]">
          <span className="absolute inline-flex size-full rounded-full bg-live opacity-60 motion-safe:animate-ping" />
          <span className="relative inline-flex size-[7px] rounded-full bg-live" />
        </span>
        <span>
          {data ? <AnimatedNumber value={live} /> : <span className="bone inline-block h-3 w-4 rounded align-middle" />} live
        </span>
      </span>
      <span aria-hidden className="h-3.5 w-px bg-line-2" />
      <span className="flex items-center gap-1.5" title="Unique visitors: each browser counts once">
        <Users className="size-[14px]" strokeWidth={2} aria-hidden />
        <span>
          {data ? <AnimatedNumber value={data.visitors} /> : <span className="bone inline-block h-3 w-9 rounded align-middle" />}{' '}
          {data?.visitors === 1 ? 'visitor' : 'visitors'}
        </span>
      </span>
    </div>
  )
}
