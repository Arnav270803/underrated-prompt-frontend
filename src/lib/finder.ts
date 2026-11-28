/**
 * The prompt finder: three quick questions, answered in the browser from the search index. Nothing is sent
 * anywhere and nothing is stored; the answers live in the address (/find?make=image&ai=midjourney&want=gem), so
 * the results can be bookmarked, shared and come back with the Back button.
 *
 * Pure functions, no I/O: tested by test/finder.test.ts (`npm test`).
 */
import { type Tool, TOOLS } from '../contract/catalog.ts'
import type { Prompt, PromptType } from './api/types'
import { formatCompact, timeAgo } from './format.ts'

/* ---------------------------------------------------------------- the questions */

export type MakeId = 'image' | 'write' | 'code' | 'sound' | 'learn' | 'work'
export type WantId = 'loved' | 'gem' | 'new' | 'quick' | 'blanks' | 'example'

/** Every answer is optional: a skipped question rules nothing out. */
export interface FinderAnswers {
  make?: MakeId
  /** An AI by the name prompts list it under: "ChatGPT", "Midjourney"… */
  ai?: string
  want?: WantId
}

export interface MakeOption {
  id: MakeId
  label: string
  /** "image or video" in "No image or video prompts yet". */
  noun: string
  types: readonly PromptType[]
  /** The AIs people usually use for it: they fill up the second question when the site's prompts name fewer. */
  tools: readonly Tool[]
}

export const MAKE_OPTIONS: readonly MakeOption[] = [
  { id: 'image', label: 'Make an image or video', noun: 'image or video', types: ['image', 'video'], tools: ['Midjourney', 'GPT Image', 'Flux', 'Sora', 'Veo'] },
  { id: 'write', label: 'Write something', noun: 'writing', types: ['writing'], tools: ['ChatGPT', 'Claude', 'Gemini', 'Grok', 'DeepSeek'] },
  { id: 'code', label: 'Build or fix code', noun: 'coding', types: ['coding'], tools: ['Claude', 'ChatGPT', 'Gemini', 'DeepSeek', 'Grok'] },
  { id: 'sound', label: 'Make music or sound', noun: 'audio', types: ['audio'], tools: ['Suno', 'Udio', 'ElevenLabs'] },
  { id: 'learn', label: 'Learn something', noun: 'learning', types: ['learning'], tools: ['ChatGPT', 'Claude', 'Gemini', 'Perplexity', 'Grok'] },
  { id: 'work', label: 'Get work done', noun: 'work', types: ['productivity', 'business'], tools: ['ChatGPT', 'Claude', 'Gemini', 'Perplexity', 'Grok'] },
]

export const MAKE_BY_ID = Object.fromEntries(MAKE_OPTIONS.map((o) => [o.id, o])) as Record<MakeId, MakeOption>

export const WANT_OPTIONS: ReadonlyArray<{ id: WantId; label: string }> = [
  { id: 'loved', label: 'Tried and loved' },
  { id: 'gem', label: 'A hidden gem' },
  { id: 'new', label: 'Something new' },
  { id: 'quick', label: 'Copy and go' },
  { id: 'blanks', label: 'Fill in my details' },
  { id: 'example', label: 'Show me the result' },
]

export const WANT_BY_ID = Object.fromEntries(WANT_OPTIONS.map((o) => [o.id, o])) as Record<WantId, (typeof WANT_OPTIONS)[number]>

/** What someone who skipped the first question most likely uses. */
const USUAL_TOOLS: readonly Tool[] = ['ChatGPT', 'Claude', 'Gemini', 'Midjourney', 'GPT Image']

/** A prompt marked "Any chatbot" works with each of these. */
const ANY_CHATBOT: Tool = 'Any chatbot'
const CHATBOTS: ReadonlySet<string> = new Set<Tool>(['ChatGPT', 'Claude', 'Gemini', 'Grok', 'DeepSeek', 'Perplexity'])

/* ---------------------------------------------------------------- answers ↔ the address */

const slug = (tool: string) => tool.toLowerCase().replace(/[^a-z0-9]+/g, '-')
const TOOL_BY_SLUG = new Map(TOOLS.filter((tool) => tool !== ANY_CHATBOT).map((tool) => [slug(tool), tool]))

/** Unknown or mistyped values count as skipped. */
export function parseAnswers(params: URLSearchParams): FinderAnswers {
  const answers: FinderAnswers = {}
  const make = params.get('make')
  const ai = TOOL_BY_SLUG.get(params.get('ai') ?? '')
  const want = params.get('want')
  if (MAKE_OPTIONS.some((o) => o.id === make)) answers.make = make as MakeId
  if (ai) answers.ai = ai
  if (WANT_OPTIONS.some((o) => o.id === want)) answers.want = want as WantId
  return answers
}

/** "?make=image&ai=gpt-image", or "" when everything was skipped. */
export function answersSearch(answers: FinderAnswers): string {
  const params = new URLSearchParams()
  if (answers.make) params.set('make', answers.make)
  if (answers.ai) params.set('ai', slug(answers.ai))
  if (answers.want) params.set('want', answers.want)
  const search = params.toString()
  return search ? `?${search}` : ''
}

/* ---------------------------------------------------------------- what fits */

const isKind = (prompt: Prompt, make: MakeId | undefined) => !make || MAKE_BY_ID[make].types.includes(prompt.type)

export function worksWith(prompt: Prompt, ai: string | undefined): boolean {
  return !ai || prompt.tools.includes(ai) || (CHATBOTS.has(ai) && prompt.tools.includes(ANY_CHATBOT))
}

const hasExample = (prompt: Prompt) => prompt.images.length > 0 || Boolean(prompt.sampleOutput?.trim())

/** `loved`, `gem` and `new` only change the order, so every prompt fits them. */
function fitsWant(prompt: Prompt, want: WantId | undefined): boolean {
  if (want === 'quick') return prompt.variables.length === 0
  if (want === 'blanks') return prompt.variables.length > 0
  if (want === 'example') return hasExample(prompt)
  return true
}

/** The AIs to offer in the second question: the ones the site's prompts of that kind use most, then the usual ones. */
export function toolOptions(prompts: readonly Prompt[], make: MakeId | undefined, limit = 5): string[] {
  const uses = new Map<string, number>()
  for (const prompt of prompts) {
    if (!isKind(prompt, make)) continue
    for (const tool of prompt.tools) uses.set(tool, (uses.get(tool) ?? 0) + 1)
  }
  const usual = make ? MAKE_BY_ID[make].tools : USUAL_TOOLS
  const used = [...TOOL_BY_SLUG.values()]
    .filter((tool) => uses.has(tool))
    .sort((a, b) => (uses.get(b) ?? 0) - (uses.get(a) ?? 0))
  return [...new Set<string>([...used, ...usual])].slice(0, limit)
}

/* ---------------------------------------------------------------- order: the same rules as the site's lists */

/** As the backend's src/core/ranking.ts and limits.ts: popular, underrated and new mean one thing everywhere. */
const POPULARITY = { view: 1, like: 3, copy: 6 }
const COPY_WEIGHT = 2
const PRIOR_VIEWS = 200
const DEFAULT_RATE = 0.05

const popularity = ({ stats }: Prompt) => POPULARITY.view * stats.views + POPULARITY.like * stats.likes + POPULARITY.copy * stats.copies
const engagement = ({ stats }: Prompt) => stats.likes + COPY_WEIGHT * stats.copies

/** Newer first, then by ID, so every order is stable. (ISO dates compare as text.) */
function tieBreak(a: Prompt, b: Prompt): number {
  if (a.publishedAt !== b.publishedAt) return a.publishedAt < b.publishedAt ? 1 : -1
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

/** Best score first. Scores are computed once per prompt. */
function orderBy(prompts: readonly Prompt[], score: (prompt: Prompt) => number): Prompt[] {
  return prompts
    .map((prompt) => ({ prompt, score: score(prompt) }))
    .sort((a, b) => b.score - a.score || tieBreak(a.prompt, b.prompt))
    .map(({ prompt }) => prompt)
}

/** The less-seen half first, best rate of likes and copies per view first; then the rest, by the same rate. */
function underratedOrder(prompts: readonly Prompt[]): Prompt[] {
  const views = prompts.map((p) => p.stats.views).sort((a, b) => a - b)
  const mid = views.length >> 1
  const median = views.length % 2 ? (views[mid] ?? 0) : ((views[mid - 1] ?? 0) + (views[mid] ?? 0)) / 2
  const totalViews = views.reduce((sum, v) => sum + v, 0)
  const average = totalViews > 0 ? prompts.reduce((sum, p) => sum + engagement(p), 0) / totalViews : DEFAULT_RATE
  const rate = (p: Prompt) => (engagement(p) + PRIOR_VIEWS * average) / (p.stats.views + PRIOR_VIEWS)
  const ranked = orderBy(prompts, rate)
  return [...ranked.filter((p) => p.stats.views <= median), ...ranked.filter((p) => p.stats.views > median)]
}

function ordered(prompts: readonly Prompt[], want: WantId | undefined): Prompt[] {
  if (want === 'gem') return underratedOrder(prompts)
  if (want === 'new') return [...prompts].sort(tieBreak)
  return orderBy(prompts, popularity)
}

/* ---------------------------------------------------------------- results */

export interface FinderResults {
  /** Fits every answer, best first. */
  exact: Prompt[]
  /** The right kind of prompt, but for another AI or without the third answer. Fewest misses first. */
  close: Prompt[]
  /** Only when the site has nothing of that kind yet: everything else, what fits the other answers first. */
  others: Prompt[]
}

export function findPrompts(prompts: readonly Prompt[], answers: FinderAnswers): FinderResults {
  const byMisses = (list: readonly Prompt[]): [Prompt[], Prompt[], Prompt[]] => {
    const groups: [Prompt[], Prompt[], Prompt[]] = [[], [], []]
    for (const prompt of ordered(list, answers.want)) {
      const misses = Number(!worksWith(prompt, answers.ai)) + Number(!fitsWant(prompt, answers.want))
      groups[misses as 0 | 1 | 2].push(prompt)
    }
    return groups
  }
  const kind = answers.make ? prompts.filter((prompt) => isKind(prompt, answers.make)) : prompts
  if (kind.length === 0) return { exact: [], close: [], others: byMisses(prompts).flat() }
  const [exact, one, two] = byMisses(kind)
  return { exact, close: [...one, ...two], others: [] }
}

const times = (count: number) => (count === 1 ? 'once' : `${formatCompact(count)} times`)
const plural = (count: number, word: string) => `${formatCompact(count)} ${word}${count === 1 ? '' : 's'}`

/** Why a prompt is in the results, in a few words: "Works with Midjourney", "3 blanks to fill in"… */
export function matchReasons(prompt: Prompt, answers: FinderAnswers, now = Date.now()): string[] {
  const { likes, copies, views } = prompt.stats
  const reasons: string[] = []

  if (answers.ai && prompt.tools.includes(answers.ai)) reasons.push(`Works with ${answers.ai}`)
  else if (answers.ai && worksWith(prompt, answers.ai)) reasons.push('Works with any chatbot')
  else if (prompt.tools.length) reasons.push(`Made for ${prompt.tools.slice(0, 2).join(' and ')}`)

  const blanks = prompt.variables.length
  switch (answers.want) {
    case 'loved':
      if (copies) reasons.push(`Copied ${times(copies)}`)
      else if (likes) reasons.push(`Liked ${times(likes)}`)
      break
    case 'gem': {
      const loved = likes + copies
      if (loved) reasons.push(`${loved === 1 ? '1 like or copy' : `${formatCompact(loved)} likes and copies`} from ${plural(views, 'view')}`)
      else reasons.push(views ? `${plural(views, 'view')} so far` : 'Not opened yet')
      break
    }
    case 'new':
      reasons.push(`Added ${timeAgo(prompt.publishedAt, now)}`)
      break
    case 'quick':
    case 'blanks':
      reasons.push(blanks ? `${plural(blanks, 'blank')} to fill in` : 'Nothing to fill in')
      break
    case 'example':
      reasons.push(prompt.images.length ? 'Shows a result' : hasExample(prompt) ? 'Shows a sample output' : 'No example yet')
      break
  }
  return reasons
}

/* ---------------------------------------------------------------- surprise me */

const SURPRISE_POOL = 10

/** One of the best underrated prompts this browser hasn't saved, liked or copied. `candidates`: best first. */
export function pickSurprise(candidates: readonly Prompt[], seen: ReadonlySet<string>, random: () => number = Math.random): Prompt | null {
  const fresh = candidates.filter((prompt) => !seen.has(prompt.id))
  const pool = (fresh.length ? fresh : candidates).slice(0, SURPRISE_POOL)
  return pool[Math.floor(random() * pool.length)] ?? null
}
