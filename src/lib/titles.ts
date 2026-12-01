/** How a title is set on its page. Pure: tested by test/detail.test.ts. */

export type TitleSize = 'xl' | 'lg' | 'md' | 'sm'

/**
 * A short one as large as a masthead, a long one so that it keeps to two or three lines. A word that can't be broken has to
 * fit into a phone's line.
 */
export function titleSize(title: string): TitleSize {
  const length = title.trim().length
  const longest = Math.max(0, ...title.split(/[\s-]+/).map((part) => part.length))
  if (length <= 16 && longest <= 12) return 'xl'
  if (length <= 46 && longest <= 18) return 'lg'
  if (length <= 80 && longest <= 22) return 'md'
  return 'sm'
}

/** A dash between words stays at the end of its line: none starts with one. */
export const tiedDashes = (title: string) => title.replace(/ ([–—]) /g, '\u00a0$1 ')
