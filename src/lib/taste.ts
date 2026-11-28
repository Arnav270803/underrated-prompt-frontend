/**
 * Your taste: what this browser has copied, used, saved, liked and opened, summed up in a name, a sentence and a few
 * bars. Worked out from localStorage alone (src/lib/hooks/local.ts): no request, no account, nothing sent.
 *
 * Pure functions, no I/O: tested by test/taste.test.ts (`npm test`).
 */
import type { PromptType } from './api/types'

/** What the taste needs to know about a prompt. */
export interface PromptTraits {
  type: PromptType
  tools: readonly string[]
  tags: readonly string[]
}

/** The prompts (by ID) this browser has done each thing with. */
export interface TasteSignals {
  copied: readonly string[]
  /** Opened in an AI tool from here ("Open in ChatGPT"). */
  used: readonly string[]
  saved: readonly string[]
  liked: readonly string[]
  /** Their page was opened. */
  opened: readonly string[]
}

export type RoleId = 'maker' | 'collector' | 'explorer'

export const ROLE_LABEL: Record<RoleId, string> = { maker: 'Maker', collector: 'Collector', explorer: 'Explorer' }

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
  /** The top categories, biggest first (at most TOP_TYPES). */
  shares: TasteShare[]
  /** What all other categories add up to: 100 minus the shares. */
  rest: number
  /** The tool that comes up most. */
  tool: string | null
  /** The tags that come up most (at most TOP_TAGS). */
  tags: string[]
  /** How many prompts it's made from. */
  prompts: number
}

/** A prompt copied or opened in a tool was used; a saved one is meant to be; a liked one was enjoyed; an opened one was looked at. */
const WEIGHT: Record<keyof TasteSignals, number> = { copied: 6, used: 6, saved: 4, liked: 2, opened: 1 }
const SIGNALS = Object.keys(WEIGHT) as Array<keyof TasteSignals>
export const TOP_TYPES = 3
export const TOP_TAGS = 3

/** null: no history yet. IDs nothing is known about are left out, and an ID listed twice counts once. */
export function readTaste(signals: TasteSignals, traits: ReadonlyMap<string, PromptTraits>): Taste | null {
  const weights = new Map<string, number>()
  const known = {} as Record<keyof TasteSignals, Set<string>>
  for (const signal of SIGNALS) {
    known[signal] = new Set(signals[signal].filter((id) => traits.has(id)))
    for (const id of known[signal]) weights.set(id, (weights.get(id) ?? 0) + WEIGHT[signal])
  }
  if (!weights.size) return null

  const types = new Map<PromptType, number>()
  const tools = new Map<string, number>()
  const tags = new Map<string, number>()
  const add = <T>(map: Map<T, number>, key: T, weight: number) => map.set(key, (map.get(key) ?? 0) + weight)
  for (const [id, weight] of weights) {
    const prompt = traits.get(id)!
    add(types, prompt.type, weight)
    for (const tool of new Set(prompt.tools)) add(tools, tool, weight)
    for (const tag of new Set(prompt.tags)) add(tags, tag, weight)
  }

  const shares = percentages(types).slice(0, TOP_TYPES)
  const topTags = ranked(tags).slice(0, TOP_TAGS)
  const counts: RoleCounts = {
    copied: known.copied.size,
    makes: new Set([...known.copied, ...known.used]).size,
    saves: known.saved.size,
    categories: types.size,
    top: shares[0]!.percent,
  }
  const role = roleOf(counts)
  return {
    vibe: vibeOf(types, tags),
    role,
    summary: `${habit(role, counts)}, and you love ${subject(topTags, shares)}.`,
    shares,
    rest: 100 - shares.reduce((sum, share) => sum + share.percent, 0),
    tool: ranked(tools)[0] ?? null,
    tags: topTags,
    prompts: weights.size,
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

/* ---------------------------------------------------------------- the type: Maker, Collector or Explorer */

export interface RoleCounts {
  copied: number
  /** Prompts copied or used (one that was both counts once). */
  makes: number
  saves: number
  /** How many categories, and the biggest one's share in percent. */
  categories: number
  top: number
}

/** An Explorer goes for at least this many categories, with none above this share. */
export const EXPLORER_CATEGORIES = 4
export const EXPLORER_TOP_SHARE = 40

const isBroad = ({ categories, top }: RoleCounts) => categories >= EXPLORER_CATEGORIES && top <= EXPLORER_TOP_SHARE

/**
 * Explorer: breadth across categories (or only looking and liking so far). Otherwise Maker when copies and uses
 * dominate, Collector when saves do. A tie goes to Maker: using a prompt says more than keeping it.
 */
export function roleOf(counts: RoleCounts): RoleId {
  if (isBroad(counts) || counts.makes + counts.saves === 0) return 'explorer'
  return counts.makes >= counts.saves ? 'maker' : 'collector'
}

/** "You copy more than you save". */
export function habit(role: RoleId, counts: RoleCounts): string {
  const { copied, makes, saves, categories } = counts
  // "copy" while every use was a copy, so the sentence never claims more copies than there were.
  const verb = makes === copied ? 'copy' : 'use'
  switch (role) {
    case 'maker':
      if (!saves) return makes === copied ? 'You copy without hesitating' : 'You put prompts straight to work'
      return makes === saves ? `You ${verb} as much as you save` : `You ${verb} more than you save`
    case 'collector':
      return makes ? `You save more than you ${verb}` : 'You save for later'
    case 'explorer':
      return isBroad(counts) ? `You explore ${categories} kinds of prompts` : 'You look before you pick'
  }
}

/** "travel, portrait and cinematic prompts": the top tags, or the top categories when nothing is tagged. */
function subject(tags: readonly string[], shares: readonly TasteShare[]): string {
  const words = tags.length ? tags.map((tag) => tag.replaceAll('-', ' ')) : shares.map((share) => share.type).filter((type) => type !== 'other')
  if (!words.length) return 'all kinds of prompts'
  return `${words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0]} prompts`
}

/* ---------------------------------------------------------------- the vibe: the fun half of the name */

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

/** When the tags say little, the categories do. */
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
/** A category counts for this much of a tag. */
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
