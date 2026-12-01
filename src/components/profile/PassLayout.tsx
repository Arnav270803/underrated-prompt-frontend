/** Where a creator's pass is on a page, and what there is of it before it is there. (The pass itself: CreatorPass.tsx.) */
import type { ReactNode } from 'react'
import { Bone } from '@/components/ui/skeleton'

/** The pass beside the prompts; on phones and small windows, above them. */
export function PassLayout({ pass, children }: { pass: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-x-8 gap-y-8 lg:grid-cols-[306px_minmax(0,1fr)] xl:grid-cols-[346px_minmax(0,1fr)] xl:gap-x-10">
      {/* It stays while the prompts scroll by, where the window is tall enough to show all of it. */}
      <div className="min-w-0 lg:self-start lg:[@media(min-height:900px)]:sticky lg:[@media(min-height:900px)]:top-[75px]">{pass}</div>
      <div className="min-w-0 lg:pt-11">{children}</div>
    </div>
  )
}

/** Comes from under the top bar and goes into the slot. (The card turns around it.) */
export function Strap() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -top-2.5 left-1/2 z-10 h-[84px] w-[46px] -translate-x-1/2 bg-linear-to-b from-accent to-accent-2 shadow-[0_6px_14px_-8px_rgb(0_0_0/0.8)]"
    >
      {/* Stitching along both edges, and the shade where it goes in. */}
      <span className="absolute inset-y-0 left-[5px] border-l border-dashed border-accent-ink/25" />
      <span className="absolute inset-y-0 right-[5px] border-r border-dashed border-accent-ink/25" />
      <span className="absolute inset-x-0 bottom-0 h-5 bg-linear-to-b from-transparent to-black/45" />
    </div>
  )
}

/** While the pass is loading: its strap, its slot, and blank otherwise. */
export function PassSkeleton() {
  return (
    <div className="relative mx-auto w-full max-w-[400px] pt-11 lg:max-w-none" aria-hidden>
      <Strap />
      <div className="flex flex-col items-center rounded-[24px] border border-accent/20 bg-linear-to-b from-raised to-card px-6 pb-6 pt-[18px]">
        <span className="block h-[25px] w-[94px] rounded-full border border-line-3 bg-ink shadow-[inset_0_2px_5px_rgb(0_0_0/0.7)]" />
        <Bone className="mt-6 size-[148px] rounded-[22%]" />
        <Bone className="mt-6 h-6 w-40" />
        <Bone className="mt-4 h-3 w-28" />
        <Bone className="mt-6 h-3 w-56" />
        <Bone className="mt-9 h-2 w-full rounded-full" />
        <div className="mt-6 flex w-full justify-around">
          {[0, 1, 2].map((i) => (
            <Bone key={i} className="size-[54px] rounded-full" />
          ))}
        </div>
        <Bone className="mt-8 h-12 w-full rounded-lg" />
      </div>
    </div>
  )
}
