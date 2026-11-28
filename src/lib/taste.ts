/**
 * Your taste: what this browser has saved, liked and copied, summed up in a name, a sentence and a few bars.
 * Worked out in the browser from the search index. Nothing is sent or stored; it's recomputed when the page opens.
 *
 * Pure functions, no I/O: tested by test/taste.test.ts (`npm test`).
 */
import type { Prompt, PromptType } from './api/types'

export interface TasteSignals {
  saved: readonly string[]
  liked: readonly string[]
  copied: readonly string[]
}

export type RoleId = 'maker' | 'collector' | 'fan' | 'explorer'

export const ROLE_LABEL: Record<RoleId, string> = { maker: 'Maker', collector: 'Collector', fan: 'Fan', explorer: 'Explorer' }

export interface TasteShare {
  type: PromptType
  /** Whole percent. All types together make exactly 100. */
  percent: number
}

export interface Taste {
  /** "Golden-hour" */
  vibe: string
  role: RoleId
  /** "You copy more than you save, and you love travel and portrait prompts." */
  summary: string
  /** The top types, biggest first (at most TOP_TYPES). */
  shares: TasteShare[]
  /** What all other types add up to: 100 minus the shares. */
  rest: number
  /** The tags that come up most (at most TOP_TAGS). */
  tags: string[]
  /** How many prompts it's made from. */
  prompts: number
}

/** `need` prompts saved, liked or copied show your taste; `have` so far. */
export type TasteResult = { ready: true; taste: Taste } | { ready: false; have: number; need: number }

/** A copied prompt was used, a saved one is meant to be, a liked one was enjoyed. */
const WEIGHT = { copied: 3, saved: 2, liked: 1 } as const
export const TOP_TYPES = 3
export const TOP_TAGS = 3
const PROMPTS_NEEDED = 3

/** A taste needs a few prompts to mean anything (or all of them, on a site with fewer). */
export function promptsNeeded(catalogSize: number): number {
  return Math.max(1, Math.min(PROMPTS_NEEDED, catalogSize))
}

export function readTaste(signals: TasteSignals, prompts: readonly Prompt[]): TasteResult {
  const byId = new Map(prompts.map((prompt) => [prompt.id, prompt]))
  const weights = new Map<Prompt, number>()
  // Prompts no longer on the site don't count; neither does the same ID twice.
  const add = (ids: readonly string[], weight: number): number => {
    const known = new Set(ids.flatMap((id) => byId.get(id) ?? []))
    for (const prompt of known) weights.set(prompt, (weights.get(prompt) ?? 0) + weight)
    return known.size
  }
  const copied = add(signals.copied, WEIGHT.copied)
  const saved = add(signals.saved, WEIGHT.saved)
  const liked = add(signals.liked, WEIGHT.liked)

  const need = promptsNeeded(prompts.length)
  if (weights.size < need) return { ready: false, have: weights.size, need }

  const types = new Map<PromptType, number>()
  const tags = new Map<string, number>()
  for (const [prompt, weight] of weights) {
    types.set(prompt.type, (types.get(prompt.type) ?? 0) + weight)
    for (const tag of new Set(prompt.tags)) tags.set(tag, (tags.get(tag) ?? 0) + weight)
  }
  const all = percentages(types)
  const shares = all.slice(0, TOP_TYPES)
  const topTags = ranked(tags).slice(0, TOP_TAGS)
  const role = roleOf(copied, saved, liked)
  return {
    ready: true,
    taste: {
      vibe: vibeOf(types, tags),
      role,
      summary: `${habit(role, copied, saved, liked)}, and you love ${subject(topTags, shares)}.`,
      shares,
      rest: 100 - shares.reduce((sum, share) => sum + share.percent, 0),
      tags: topTags,
      prompts: weights.size,
    },
  }
}

/** Biggest first; equal ones in alphabetical order, so the result never changes by itself. */
function ranked<T extends string>(weights: ReadonlyMap<T, number>): T[] {
  return [...weights].sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1)).map(([key]) => key)
}

/** Whole percentages that make exactly 100 (largest remainder), biggest first. */
export function percentages(weights: ReadonlyMap<PromptType, number>): TasteShare[] {
  const total = [...weights.values()].reduce((sum, weight) => sum + weight, 0)
  if (total <= 0) return []
  const shares = ranked(weights).map((type) => {
    const exact = ((weights.get(type) ?? 0) / total) * 100
    return { type, percent: Math.floor(exact), remainder: exact - Math.floor(exact) }
  })
  const missing = 100 - shares.reduce((sum, share) => sum + share.percent, 0)
  // (The sort is stable: of equal remainders, the bigger share gets the point.)
  for (const share of [...shares].sort((a, b) => b.remainder - a.remainder).slice(0, missing)) share.percent += 1
  return shares.map(({ type, percent }) => ({ type, percent })).sort((a, b) => b.percent - a.percent)
}

/* ---------------------------------------------------------------- the role: what you do most */

export function roleOf(copied: number, saved: number, liked: number): RoleId {
  const most = Math.max(copied, saved, liked)
  if ([copied, saved, liked].filter((count) => count === most).length > 1) return 'explorer'
  return copied === most ? 'maker' : saved === most ? 'collector' : 'fan'
}

/** "You copy more than you save": what you do most, against what you do next most. */
export function habit(role: RoleId, copied: number, saved: number, liked: number): string {
  switch (role) {
    case 'maker':
      if (!saved && !liked) return 'You copy without hesitating'
      return saved >= liked ? 'You copy more than you save' : 'You copy more than you like'
    case 'collector':
      if (!copied && !liked) return 'You save for later'
      return copied >= liked ? 'You save more than you copy' : 'You save more than you like'
    case 'fan':
      if (!copied && !saved) return 'You know what you like'
      return copied >= saved ? 'You like more than you copy' : 'You like more than you save'
    case 'explorer':
      if (copied === saved && saved === liked) return 'You copy, save and like in equal measure'
      if (copied === saved) return 'You copy as much as you save'
      return copied === liked ? 'You copy as much as you like' : 'You save as much as you like'
  }
}

/** "travel, portrait and cinematic prompts": the top tags, or the top types when nothing is tagged. */
function subject(tags: readonly string[], shares: readonly TasteShare[]): string {
  const words = tags.length ? tags.map((tag) => tag.replaceAll('-', ' ')) : shares.map((share) => share.type).filter((type) => type !== 'other')
  if (!words.length) return 'all kinds of prompts'
  return `${words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0]} prompts`
}

/* ---------------------------------------------------------------- the vibe: what it's about */

/** The words (tags, or parts of them) each vibe goes by. Each word belongs to one vibe. */
export const VIBES: ReadonlyArray<{ name: string; words: readonly string[] }> = [
  {
    name: 'Golden-hour',
    words: 'golden-hour golden sunset sunrise travel landscape nature mountain mountains coast beach ocean aerial drone light warm cinematic portrait portraits photo photos photography pets animals retouching restoration'.split(' '),
  },
  { name: 'Neon', words: 'neon cyberpunk night city futuristic sci-fi synthwave vaporwave anime glow robot space'.split(' ') },
  { name: 'Studio', words: 'product products studio food ecommerce brand branding packaging fashion logo mockup advert ads commercial'.split(' ') },
  { name: 'Blueprint', words: 'architecture 3d 3d-render render interior design workspace lifestyle furniture house ui ux dashboard wireframe'.split(' ') },
  { name: 'Storybook', words: 'illustration character characters fantasy story storytelling comic kids worldbuilding roleplay rpg game games fairytale watercolor cartoon'.split(' ') },
  { name: 'Rainy-day', words: 'cozy moody rain rainy still-life autumn winter calm ambient lofi lo-fi chill'.split(' ') },
  { name: 'Midnight', words: 'typescript javascript python react tailwind sql postgres api code coding debugging refactor performance automation devops openai git testing css html database'.split(' ') },
  { name: 'Inkwell', words: 'email emails copywriting blog essay newsletter poem poetry tone editing outreach linkedin networking writing letter script speech'.split(' ') },
  { name: 'Boardroom', words: 'sales b2b marketing strategy startup pitch seo landing-page finance amazon pricing business ecommerce-ops growth'.split(' ') },
  { name: 'Clockwork', words: 'meeting meetings notes planning checklist productivity teamwork habits schedule workflow summary organization tasks'.split(' ') },
  { name: 'Curious', words: 'research papers study learning math science explain language exam history books quiz'.split(' ') },
  { name: 'Vinyl', words: 'music instrumental song songs beat beats jazz guitar vocals podcast sound audio'.split(' ') },
  { name: 'Big-screen', words: 'video film movie trailer storyboard b-roll animation reel'.split(' ') },
  { name: 'Wildcard', words: 'humor funny party meme memes joke jokes random fun'.split(' ') },
]

const VIBE_OF_WORD = new Map(VIBES.flatMap(({ name, words }) => words.map((word) => [word, name] as const)))

/** When the tags say little, the types do. */
const VIBE_OF_TYPE: Record<PromptType, string> = {
  image: 'Golden-hour',
  video: 'Big-screen',
  writing: 'Inkwell',
  coding: 'Midnight',
  audio: 'Vinyl',
  learning: 'Curious',
  business: 'Boardroom',
  productivity: 'Clockwork',
  fun: 'Wildcard',
  other: 'Free-range',
}
/** A type counts for this much of a tag. */
const TYPE_VIBE_WEIGHT = 0.5

export function vibeOf(types: ReadonlyMap<PromptType, number>, tags: ReadonlyMap<string, number>): string {
  const scores = new Map<string, number>()
  const add = (vibe: string | undefined, weight: number) => vibe && scores.set(vibe, (scores.get(vibe) ?? 0) + weight)
  for (const [tag, weight] of tags) {
    const whole = VIBE_OF_WORD.get(tag)
    if (whole) add(whole, weight)
    else {
      const parts = tag.split('-')
      for (const part of parts) add(VIBE_OF_WORD.get(part), weight / parts.length)
    }
  }
  for (const [type, weight] of types) add(VIBE_OF_TYPE[type], weight * TYPE_VIBE_WEIGHT)
  return ranked(scores)[0] ?? 'Free-range'
}

/** "Golden-hour Maker" */
export const tasteTitle = (taste: Pick<Taste, 'vibe' | 'role'>) => `${taste.vibe} ${ROLE_LABEL[taste.role]}`
