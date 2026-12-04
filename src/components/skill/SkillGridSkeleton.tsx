import { CARD_FOOTER } from '@/components/prompt/PromptGridSkeleton'
import { Bone, BoneLine } from '@/components/ui/skeleton'

export const SKILL_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(290px,100%),1fr))] gap-x-4 gap-y-5'

/** The cards of the Skills page before they are there: each line as tall as its own. */
export function SkillGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className={SKILL_GRID} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col rounded-[14px] border border-line bg-card p-2">
          <div className="px-2 pt-3">
            <BoneLine className="h-[22px]" bone="h-3 w-20" />
            <BoneLine className="mt-2 h-[25px]" bone="h-4 w-3/5" />
            <BoneLine className="mt-1.5 h-[20.25px]" bone="h-2.5 w-full" />
            <BoneLine className="h-[20.25px]" bone="h-2.5 w-2/3" />
            <div className="mb-3.5 pt-3.5">
              <Bone className="h-9 w-full rounded-[8px]" />
            </div>
          </div>
          <div className={CARD_FOOTER}>
            <Bone className="h-2.5 w-20" />
            <Bone className="h-2.5 w-16" />
          </div>
        </div>
      ))}
    </div>
  )
}
