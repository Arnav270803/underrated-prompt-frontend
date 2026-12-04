/** A detail page's one column, in the middle of whatever room there is. */
export const COLUMN = 'mx-auto max-w-[840px] px-1 sm:px-3'

/** The way back on the left, "⋯" on the right. On a phone, above everything (the picture comes next). */
export const TOP = 'flex min-h-10 items-center justify-between gap-3 max-sm:order-[-2]'

/** The pictures: under the rail; on a phone, first, straight under the way back. */
export const PICTURES = 'mt-6 max-sm:order-[-1] max-sm:mb-1 max-sm:mt-1.5 sm:mt-[34px]'

/** A phone has the numbers under what is copied, not in the rail. */
export const PHONE_STATS = 'mt-5 justify-center border-y border-line py-3 sm:hidden'

/** Where the title and what it does give room to the provenance tag, beside what it does. Narrower: the tag is under it. */
export const BESIDE = 'min-[860px]:grid min-[860px]:grid-cols-[minmax(0,1fr)_380px] min-[860px]:gap-x-6'
