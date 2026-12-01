/** A prompt's or a skill's page before there is one: the same lines in the same places, so that nothing jumps. */
import { cn } from '@/lib/cn'
import { Bone, BoneLine, Loading } from '../ui/skeleton'
import { COLUMN } from './column'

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
      {/* The title: the two lines of a prompt's, the one of a skill's */}
      {prompt ? (
        <div className="mt-5 sm:mt-8">
          <BoneLine className="h-[45px] sm:h-[63px] lg:h-[80px]" bone="h-[70%] w-[88%]" />
          <BoneLine className="h-[45px] sm:h-[63px] lg:h-[80px]" bone="h-[70%] w-[54%]" />
        </div>
      ) : (
        <BoneLine className="mt-6 h-[63px] sm:mt-9 sm:h-[94px] lg:h-[110px]" bone="h-[70%] w-[62%] sm:w-[46%]" />
      )}
      {/* What it does */}
      <div className={prompt ? 'mt-3.5 sm:mt-5' : 'mt-3 sm:mt-4'}>
        <BoneLine className="h-[25.5px] sm:h-[30px]" bone="h-3.5 w-[92%] sm:w-[78%]" />
        <BoneLine className="h-[25.5px] sm:hidden" bone="h-3.5 w-[46%]" />
      </div>
      {/* Whose */}
      <div className="mt-[18px] sm:mt-[30px]">
        <BoneLine className="h-[27px] sm:h-[25.6px]" bone="h-3.5 w-[86%] sm:w-[62%]" />
        <BoneLine className="mt-1.5 h-[21.6px] sm:mt-0 sm:h-[24.3px]" bone="h-3 w-[72%] sm:w-[58%]" />
        <BoneLine className="mt-0.5 h-[21.6px] sm:mt-0 sm:h-[24.3px]" bone="h-3 w-[58%] sm:w-[36%]" />
        <BoneLine className="h-11 sm:hidden" bone="h-3 w-full" />
      </div>
      {/* The rail */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-y border-line py-1 sm:mt-[30px] sm:py-3">
        <div className="flex gap-x-[18px] py-1.5 sm:gap-x-[30px] sm:py-0">
          <BoneLine className="h-[30px] sm:h-[34.5px]" bone="h-4 w-[84px]" />
          <BoneLine className="h-[30px] sm:h-[34.5px]" bone="h-4 w-[84px]" />
          {prompt && <BoneLine className="h-[30px] sm:h-[34.5px]" bone="h-4 w-[60px]" />}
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
