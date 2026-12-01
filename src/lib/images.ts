/**
 * Example images of prompts and skills: which one a card shows, how many more there are, what each is called, and their
 * order. Pure: tested by test/images.test.ts (`npm test`). (Making the files: image.ts.)
 */
import type { Prompt, PromptImage } from './api/types'
import { getPreview } from './prompt-utils.ts'

/** What a skill's card shows: the first thing it made. */
export const coverOf = (images: readonly PromptImage[] = []): PromptImage | undefined => images.find((image) => image.role === 'result') ?? images[0]

/** How many of a prompt's images its card doesn't show. (Before and after are on it together.) */
export function moreThanOnCard(prompt: Pick<Prompt, 'images' | 'sampleOutput' | 'body'>): number {
  const shown = getPreview(prompt).kind === 'beforeAfter' ? 2 : 1
  return Math.max(0, prompt.images.length - shown)
}

/** What an image is called where it's shown by itself: what its maker says it shows, or else what it belongs to. */
export function imageLabel(image: Pick<PromptImage, 'alt' | 'role'>, index: number, total: number, title: string): string {
  const alt = image.alt.trim()
  if (alt) return alt
  const what = image.role === 'input' ? 'Starting image' : 'Example result'
  return total > 1 ? `${what}, image ${index + 1} of ${total}: ${title}` : `${what}: ${title}`
}

/** The list with one of it somewhere else. Past either end, it stays as it is. */
export function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list]
  if (from < 0 || from >= list.length || to < 0 || to >= list.length) return next
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item!)
  return next
}

/** One after another, and around again. */
export const stepped = (index: number, step: number, total: number) => (total ? (index + step + total) % total : 0)
