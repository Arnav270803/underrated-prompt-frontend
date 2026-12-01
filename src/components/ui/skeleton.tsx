/**
 * What is there while something is being read: lines and blocks where its own will be. They come in after a moment (what is
 * read at once shows none) and breathe slowly; where less motion is asked for, they just are (src/index.css).
 */
import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Around all of it. A screen reader hears the label, once. */
export function Loading({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className={cn('skeleton', className)}>
      {children}
    </div>
  )
}

/** One line, or one block. */
export function Bone({ className, style }: { className?: string; style?: CSSProperties }) {
  return <span aria-hidden style={style} className={cn('bone block', className)} />
}

/** A line of text: as tall as its line will be, with a thin bone in the middle of it. */
export function BoneLine({ className, bone }: { className: string; bone: string }) {
  return (
    <span aria-hidden className={cn('flex items-center', className)}>
      <Bone className={bone} />
    </span>
  )
}
