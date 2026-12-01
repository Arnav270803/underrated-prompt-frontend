import { Bone, BoneLine } from '@/components/ui/skeleton'
import { useShowStats } from '@/lib/hooks/local'

export const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-x-[11px] gap-y-[15px]'
/** Beside something else (a creator's pass): a little less for each card. */
export const NARROW_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(226px,1fr))] gap-x-[11px] gap-y-[15px]'

/** Prompt cards before they are there: each line as tall as its own. */
export function PromptGridSkeleton({ count = 10, narrow = false }: { count?: number; narrow?: boolean }) {
  const { shown: statsShown } = useShowStats()
  return (
    <div className={narrow ? NARROW_GRID : GRID} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-[10px] border border-line bg-card">
          <Bone className="aspect-[11/8] rounded-none" />
          <div className="flex flex-col gap-[9px] px-[14px] pb-[9px] pt-[11px]">
            <BoneLine className="h-[21px]" bone="h-3.5 w-3/4" />
            <div className="flex h-[30px] items-center justify-between">
              <Bone className="h-2.5 w-20" />
              <div className="flex items-center gap-[10px]">
                <Bone className="h-[29px] w-[104px] rounded-full" />
                <Bone className="h-[18px] w-[14px]" />
              </div>
            </div>
            {statsShown && <BoneLine className="h-4" bone="h-2.5 w-24" />}
          </div>
        </div>
      ))}
    </div>
  )
}
