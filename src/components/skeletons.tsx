/**
 * Whole pages before they are there: while a page opened first still loads its code (src/routes.tsx), inside the shell that
 * is there already. Each has its page's own lines in their places. (A page whose code is there shows what it can, and
 * skeletons only for what it reads.)
 */
import { PassLayout, PassSkeleton } from './profile/PassLayout'
import { PromptGridSkeleton } from './prompt/PromptGridSkeleton'
import { SkillGridSkeleton } from './skill/SkillGridSkeleton'
import { Bone, BoneLine, Loading } from './ui/skeleton'

/** As PageHeader (ui/misc.tsx). */
function HeaderSkeleton({ described = true, actions }: { described?: boolean; actions?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 px-1 pb-5 pt-3">
      <div className="min-w-0 max-w-full">
        <BoneLine className="h-[39px]" bone="h-6 w-36" />
        {described && <BoneLine className="mt-1.5 h-[23.5px]" bone="h-3 w-[440px] max-w-[76vw]" />}
      </div>
      {actions && <Bone className={actions} />}
    </div>
  )
}

export function TrendingSkeleton() {
  return (
    <Loading label="Loading trending prompts">
      <HeaderSkeleton actions="h-[42px] w-[300px] max-w-full rounded-full" />
      <PromptGridSkeleton count={10} />
    </Loading>
  )
}

export function SkillsSkeleton() {
  return (
    <Loading label="Loading skills">
      <HeaderSkeleton />
      <div aria-hidden className="flex gap-[6px] overflow-hidden pb-[13px]">
        {['w-[124px]', 'w-[62px]', 'w-[86px]', 'w-[82px]', 'w-[92px]', 'w-[92px]', 'w-[82px]', 'w-[94px]'].map((width, i) => (
          <Bone key={i} className={`h-[31px] shrink-0 rounded-full ${width}`} />
        ))}
      </div>
      <SkillGridSkeleton />
    </Loading>
  )
}

export function ProfileSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    // (Not the pass: its strap is a bright one.)
    <Loading label="Loading profile" className="px-1" still>
      <PassLayout pass={<PassSkeleton />}>
        <div className="breathing">
          <BoneLine className="mb-4 h-[39px]" bone="h-6 w-32" />
          <PromptGridSkeleton count={cards} narrow />
        </div>
      </PassLayout>
    </Loading>
  )
}

export function SavedSkeleton() {
  return (
    <Loading label="Loading what you saved">
      <Bone className="mb-3 mt-1 h-[132px] rounded-2xl" />
      <HeaderSkeleton />
      <PromptGridSkeleton count={5} />
    </Loading>
  )
}

/** A heading and something under it: the forms, the review queue. */
export function FormSkeleton({ label = 'Loading' }: { label?: string }) {
  return (
    <Loading label={label} className="px-1">
      <HeaderSkeleton />
      <Bone className="h-[420px] max-w-3xl rounded-2xl" />
    </Loading>
  )
}
