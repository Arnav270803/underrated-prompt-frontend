/** What the badges on a creator's pass are called, what they take and what they look like. The rules: src/contract/creator.ts. */
import { BADGE_RULES, type BadgeId } from '@/contract/creator'
import { type MarkPiece, spin } from './avatar-mark'

export interface BadgeInfo {
  label: string
  /** What it takes, as a sentence without a full stop. */
  how: string
  /** Its sign: one of the pieces the creators' marks are made of, all the way round. */
  sign: MarkPiece[]
  /** The sign stands on its corner. */
  diamond?: boolean
}

const { hiddenGem, crowdFavorite, fillInMaker, allRounder, specialist, showAndTell } = BADGE_RULES
const percent = (share: number) => `${Math.round(share * 100)}%`

export const BADGES: Record<BadgeId, BadgeInfo> = {
  'hidden-gem': {
    label: 'Hidden gem',
    how: `A prompt few have seen yet (${hiddenGem.maxSeen.toLocaleString('en-US')} people at most), and 1 in ${Math.round(1 / hiddenGem.minRate)} liked or copied it`,
    sign: spin('petal', 0, 1),
    diamond: true,
  },
  'crowd-favorite': {
    label: 'Crowd favorite',
    how: `Prompts used by ${crowdFavorite.minUsed} people or more`,
    sign: spin('wedge', 0, 1),
  },
  'fill-in-maker': {
    label: 'Fill-in maker',
    how: `${fillInMaker.minPrompts} or more prompts with {{blanks}} to fill in, and at least half of all`,
    sign: spin('bracket', 0, 1),
  },
  'all-rounder': {
    label: 'All-rounder',
    how: `Prompts in ${allRounder.minCategories} or more categories, none of them over ${percent(allRounder.maxShare)}`,
    sign: spin('bowl', 0, 1),
  },
  specialist: {
    label: 'Specialist',
    how: `${specialist.minPrompts} or more prompts in one category, and at least ${percent(specialist.minShare)} of all`,
    sign: spin('wedge', 180, 1),
    diamond: true,
  },
  'show-and-tell': {
    label: 'Show-and-tell',
    how: `${showAndTell.minPrompts} or more prompts, every one with a result to look at`,
    sign: spin('tab', 180, 1),
  },
}
