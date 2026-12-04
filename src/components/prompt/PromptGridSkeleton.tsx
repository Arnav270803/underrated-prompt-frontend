import { Bone, BoneLine } from '@/components/ui/skeleton'

/** One column on a phone; on wider screens as many as fit. */
export const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(260px,100%),1fr))] gap-x-4 gap-y-5'
/** Beside something else (a creator's pass): a little less for each card. */
export const NARROW_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(230px,100%),1fr))] gap-x-3.5 gap-y-4'

/* A card's parts, the same for the card and for its skeleton (and for a skill's card): nothing moves when it comes. */
/** The card: a thin edge, its picture inset. */
const CARD_BOX = 'relative flex flex-col rounded-[14px] border border-line bg-card p-2'
export const CARD = `group ${CARD_BOX} transition-colors duration-200 hover:border-line-3 has-[a.card-link:focus-visible]:ring-2 has-[a.card-link:focus-visible]:ring-accent`
export const CARD_MEDIA = 'relative aspect-[11/8] overflow-hidden rounded-[9px] bg-card-2'
/** In the serif of the pages, on two lines at most. */
const TITLE_SPACE = 'px-2 pb-3.5 pt-3'
export const CARD_TITLE = `line-clamp-2 break-words ${TITLE_SPACE} font-serif text-[22px] font-normal leading-[25px] tracking-[-0.005em] text-fg`
/** Under a thin line: who made it on the left, its numbers on the right. */
export const CARD_FOOTER = 'mx-2 mt-auto flex h-9 items-center justify-between gap-3 border-t border-line pt-px'

/** Prompt cards before they are there: each line as tall as its own. */
export function PromptGridSkeleton({ count = 10, narrow = false }: { count?: number; narrow?: boolean }) {
  return (
    <div className={narrow ? NARROW_GRID : GRID} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={CARD_BOX}>
          <Bone className="aspect-[11/8] rounded-[9px]" />
          <div className={TITLE_SPACE}>
            <BoneLine className="h-[25px]" bone="h-4 w-4/5" />
            {i % 3 === 1 && <BoneLine className="h-[25px]" bone="h-4 w-1/2" />}
          </div>
          <div className={CARD_FOOTER}>
            <Bone className="h-2.5 w-20" />
            <Bone className="h-2.5 w-24" />
          </div>
        </div>
      ))}
    </div>
  )
}
