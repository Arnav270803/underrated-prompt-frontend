/** What a creator's pass shows, from prompts the page has anyway. The rules are the backend's (src/contract/creator.ts). */
import { type CreatorItem, type CreatorSummary, type CreatorTotals, summarizeCreator } from '../contract/creator.ts'
import type { Prompt } from './api/types'

const creatorItem = ({ type, variables, images, sampleOutput, credit, stats }: Prompt): CreatorItem => ({
  type,
  variables,
  showsResult: Boolean(sampleOutput?.trim()) || images.some((image) => image.role === 'result'),
  credited: Boolean(credit),
  stats,
})

/** Totals, mix and badges of these approved prompts. */
export const summarize = (prompts: readonly Prompt[]): CreatorSummary => summarizeCreator(prompts.map(creatorItem))

/**
 * The creator's file is rewritten once an hour, the counters of the cards beside it every minute. So that the pass is
 * never behind the cards, each total is the file's or the cards' own sum, whichever is higher. (Without the counters,
 * the sums are 0 and the file's stand.)
 */
export function freshestTotals(file: CreatorTotals, cards: CreatorTotals): CreatorTotals {
  const higher = (key: keyof CreatorTotals) => Math.max(file[key], cards[key])
  return {
    prompts: cards.prompts,
    likes: higher('likes'),
    copies: higher('copies'),
    impressions: higher('impressions'),
    used: higher('used'),
  }
}
