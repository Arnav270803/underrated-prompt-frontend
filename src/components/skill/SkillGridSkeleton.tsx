import { Bone, BoneLine } from '@/components/ui/skeleton'

export const SKILL_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(290px,100%),1fr))] gap-x-[11px] gap-y-[15px]'

/** The cards of the Skills page before they are there: each line as tall as its own. */
export function SkillGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className={SKILL_GRID} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-[10px] border border-line bg-card">
          <div className="px-[16px] pt-[14px]">
            <BoneLine className="h-[22px]" bone="h-3 w-20" />
            <BoneLine className="mt-3 h-6" bone="h-4 w-3/5" />
            <BoneLine className="mt-1 h-[20.25px]" bone="h-2.5 w-full" />
            <BoneLine className="h-[20.25px]" bone="h-2.5 w-[94%]" />
            <BoneLine className="mb-4 h-[20.25px]" bone="h-2.5 w-2/5" />
            <Bone className="h-9 w-full rounded-[8px]" />
          </div>
          <div className="flex h-[52px] items-center justify-between px-[16px]">
            <Bone className="h-2.5 w-20" />
            <Bone className="h-[29px] w-[104px] rounded-full" />
          </div>
        </div>
      ))}
    </div>
  )
}
