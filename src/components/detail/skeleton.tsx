/** A prompt's or a skill's page before there is one: the same lines in the same places, so that nothing jumps. */
import { cn } from '@/lib/cn'
import { Bone, BoneLine, Loading } from '../ui/skeleton'
import { BESIDE, COLUMN } from './column'

const SECTION = ['96%', '88%', '93%', '61%', '90%', '78%']

export function DetailSkeleton({ kind }: { kind: 'prompt' | 'skill' }) {
  const prompt = kind === 'prompt'
  return (
    <Loading label={`Loading the ${kind}`} className={COLUMN}>
      {/* Back */}
      <BoneLine className="h-10" bone="h-3 w-[112px]" />
      {/* The line above the title */}
      <div className="mt-0.5 flex min-h-[34px] flex-wrap items-center gap-x-3 gap-y-0.5 border-b border-line pb-[9px] sm:mt-3.5 sm:min-h-[38px] sm:gap-x-[22px] sm:pb-[13px]">
        <BoneLine className="h-6" bone="h-3 w-[118px]" />
        <BoneLine className="h-6" bone="h-3 w-[92px]" />
        <BoneLine className={cn('ml-auto h-6', prompt && 'max-sm:ml-0 max-sm:basis-full')} bone="h-3 w-[92px]" />
      </div>
      <div className={BESIDE}>
        {/* The title: the two lines of a prompt's, the one of a skill's */}
        {prompt ? (
          <div className="mt-5 sm:mt-8 min-[860px]:col-span-2">
            <BoneLine className="h-[45px] sm:h-[63px] lg:h-[80px]" bone="h-[70%] w-[88%]" />
            <BoneLine className="h-[45px] sm:h-[63px] lg:h-[80px]" bone="h-[70%] w-[54%]" />
          </div>
        ) : (
          <BoneLine className="mt-6 h-[63px] sm:mt-9 sm:h-[94px] min-[860px]:col-span-2 lg:h-[110px]" bone="h-[70%] w-[62%] sm:w-[46%]" />
        )}
        {/* What it does: beside the tag, on more lines */}
        <div className={prompt ? 'mt-3.5 sm:mt-5' : 'mt-3 sm:mt-4'}>
          <BoneLine className="h-[25.5px] sm:h-[30px]" bone="h-3.5 w-[92%] sm:w-[78%] min-[860px]:w-[94%]" />
          <BoneLine className="h-[25.5px] sm:hidden min-[860px]:flex min-[860px]:h-[30px]" bone="h-3.5 w-[46%] min-[860px]:w-[58%]" />
        </div>
        {/* The provenance tag, front up */}
        <div className="flex items-start justify-end pb-[22px] pr-[22px] pt-[26px] max-sm:justify-start max-sm:pb-5 max-sm:pr-0 max-sm:pt-6">
          <span aria-hidden className="block w-[300px] max-sm:w-[calc(100%-30px)]">
            <Bone className="h-20 origin-top-right -rotate-3 rounded-[4px] max-sm:h-[70px]" />
            <BoneLine className="mt-2 h-[17px] justify-end pr-7 pointer-coarse:mt-0 pointer-coarse:h-11" bone="h-2.5 w-[120px]" />
          </span>
        </div>
      </div>
      {/* The rail: its small numbers (not on a phone: they are under the prompt there), then what to do */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-y border-line py-1 sm:mt-[30px] sm:py-3">
        <div className="flex gap-x-[18px] max-sm:hidden">
          <BoneLine className="h-5" bone="h-2.5 w-[46px]" />
          <BoneLine className="h-5" bone="h-2.5 w-[46px]" />
          {prompt && <BoneLine className="h-5" bone="h-2.5 w-[40px]" />}
        </div>
        <BoneLine className={cn('h-11 sm:h-10', prompt && 'max-sm:w-full')} bone={prompt ? 'h-3.5 w-full sm:w-[240px]' : 'h-3.5 w-[60px]'} />
      </div>
      {/* The first section */}
      <div className="mt-6 flex h-11 items-center justify-between sm:mt-[34px]">
        <Bone className="h-7 w-[112px] sm:w-[132px]" />
        <Bone className="h-11 w-[150px] rounded-[11px]" />
      </div>
      <div className="mt-5">
        {SECTION.map((width) => (
          <span key={width} aria-hidden className="flex h-[25px] items-center">
            <Bone className="h-3" style={{ width }} />
          </span>
        ))}
      </div>
    </Loading>
  )
}
