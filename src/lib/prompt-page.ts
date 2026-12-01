/**
 * What a prompt's page shows around the prompt itself: its pictures, and the prompts listed under it. Pure: tested by
 * test/prompt-page.test.ts (`npm test`).
 */
import type { CreatorTotals } from '../contract/creator.ts'
import type { CreatorPage, Prompt, PromptImage } from './api/types'
import { getPreview } from './prompt-utils.ts'

export type PagePictures =
  /** A starting image and what became of it, to compare. `more`: the others, if there are any. */
  | { kind: 'beforeAfter'; before: PromptImage; after: PromptImage; more?: PromptImage[] }
  | { kind: 'images'; images: PromptImage[] }

/**
 * The pictures above the prompt, or none. Without pictures a card shows the sample output, or else the prompt's own
 * text; on its page both have a place of their own, so neither may stand in for a picture: it would be there twice.
 */
export function pagePictures(prompt: Pick<Prompt, 'images' | 'sampleOutput' | 'body'>): PagePictures | null {
  const preview = getPreview(prompt)
  if (preview.kind === 'beforeAfter') {
    const more = prompt.images.filter((image) => image !== preview.before && image !== preview.after)
    return more.length ? { ...preview, more } : preview
  }
  // (All of them results, or all of them starting images.)
  return preview.kind === 'image' ? { kind: 'images', images: prompt.images } : null
}

/** Every one of them, in the order they are looked through. */
export const picturesOf = (pictures: PagePictures): PromptImage[] =>
  pictures.kind === 'images' ? pictures.images : [pictures.before, pictures.after, ...(pictures.more ?? [])]

/**
 * The creator's totals, in step with this prompt's numbers: your like or copy shows in both at once. That moves a number
 * by one; anything more means that the two were read at different times, and isn't added up.
 */
export function totalsNow({ totals, prompts }: Pick<CreatorPage, 'totals' | 'prompts'>, { id, stats }: Pick<Prompt, 'id' | 'stats'>): CreatorTotals {
  const then = prompts.find((prompt) => prompt.id === id)?.stats
  if (!then) return totals
  const now = (key: keyof typeof stats) => Math.max(stats[key], totals[key] + Math.max(-1, Math.min(1, stats[key] - then[key])))
  return { prompts: totals.prompts, likes: now('likes'), copies: now('copies'), impressions: now('impressions'), used: now('used') }
}

/** Cards in each list under the prompt: one row, where the column is at its widest. */
export const MORE_LIMIT = 3

/** The first few of a list that aren't this prompt. */
export function others({ id }: Pick<Prompt, 'id'>, prompts: readonly Prompt[] = []): Prompt[] {
  return prompts.filter((prompt) => prompt.id !== id).slice(0, MORE_LIMIT)
}

/**
 * The lists under the prompt: others by its creator (newest first, as their file has them), then others like it. No
 * prompt is in both, and this one is in neither.
 */
export function moreLists(
  prompt: Pick<Prompt, 'id'>,
  byCreator?: readonly Prompt[],
  related: readonly Prompt[] = [],
): { fromCreator: Prompt[]; alike: Prompt[] } {
  const fromCreator = others(prompt, byCreator)
  const shown = new Set(fromCreator.map(({ id }) => id))
  return {
    fromCreator,
    alike: others(
      prompt,
      related.filter(({ id }) => !shown.has(id)),
    ),
  }
}
