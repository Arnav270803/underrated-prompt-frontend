/**
 * The prompt finder: three quick questions that filter the Prompts grid. It works in the browser, over the feed
 * files the publisher already writes: nothing is sent and nothing is stored. The answers live in the address
 * (/?make=image&tool=midjourney&time=quick), next to the type and the sort, so a result can be bookmarked and shared.
 *
 * Pure functions, no I/O: tested by test/finder.test.ts (`npm test`).
 */
import { type Tool, TOOLS } from '../contract/catalog.ts'
import type { FeedScope, Prompt, PromptType, TypeFilter } from './api/types'

/* ---------------------------------------------------------------- the questions */

export type MakeId = 'image' | 'write' | 'code' | 'sound' | 'learn' | 'work'
export type TimeId = 'quick' | 'medium' | 'deep'

/** Every answer is optional: a skipped question rules nothing out. */
export interface FinderAnswers {
  make?: MakeId
  /** A tool by the name prompts list it under: "ChatGPT", "Midjourney"… */
  tool?: string
  time?: TimeId
}

export interface MakeOption {
  id: MakeId
  label: string
  /** "image or video" in "No image or video prompts yet". */
  noun: string
  types: readonly PromptType[]
}

export const MAKE_OPTIONS: readonly MakeOption[] = [
  { id: 'image', label: 'Make an image or video', noun: 'image or video', types: ['image', 'video'] },
  { id: 'write', label: 'Write something', noun: 'writing', types: ['writing'] },
  { id: 'code', label: 'Build or fix code', noun: 'coding', types: ['coding'] },
  { id: 'sound', label: 'Make music or sound', noun: 'audio', types: ['audio'] },
  { id: 'learn', label: 'Learn something', noun: 'learning', types: ['learning'] },
  { id: 'work', label: 'Get work done', noun: 'work', types: ['productivity', 'business'] },
]

export const MAKE_BY_ID = Object.fromEntries(MAKE_OPTIONS.map((o) => [o.id, o])) as Record<MakeId, MakeOption>

export const TIME_OPTIONS: ReadonlyArray<{ id: TimeId; label: string; hint: string }> = [
  { id: 'quick', label: 'Quick', hint: 'Under a minute' },
  { id: 'medium', label: 'Medium', hint: 'A minute or two' },
  { id: 'deep', label: 'Deep', hint: 'Long and detailed' },
]

export const TIME_BY_ID = Object.fromEntries(TIME_OPTIONS.map((o) => [o.id, o])) as Record<TimeId, (typeof TIME_OPTIONS)[number]>

/** The first answer a type chip already gives, so the finder starts where the grid is. */
export const makeOfType = (type: TypeFilter): MakeId | undefined => MAKE_OPTIONS.find((o) => type !== 'all' && o.types.includes(type))?.id

/* ---------------------------------------------------------------- how much time */

/** Reading speed (about 240 words a minute), and the time it takes to think of one blank's value. */
const CHARS_PER_SECOND = 20
const SECONDS_PER_BLANK = 20
const QUICK_SECONDS = 45
const DEEP_SECONDS = 120

/** Quick, Medium or Deep: the time it takes to read the prompt and fill in its blanks. Its length and a count, no parsing. */
export function timeOf(prompt: Pick<Prompt, 'body' | 'variables'>): TimeId {
  const seconds = prompt.body.length / CHARS_PER_SECOND + prompt.variables.length * SECONDS_PER_BLANK
  return seconds <= QUICK_SECONDS ? 'quick' : seconds <= DEEP_SECONDS ? 'medium' : 'deep'
}

/* ---------------------------------------------------------------- answers ↔ the address */

/** The finder's parameters, next to `type`, `sort` and `q`. */
export const FINDER_PARAMS = ['make', 'tool', 'time'] as const

const slug = (tool: string) => tool.toLowerCase().replace(/[^a-z0-9]+/g, '-')
const TOOL_BY_SLUG = new Map<string, Tool>(TOOLS.map((tool) => [slug(tool), tool]))

/** Unknown or mistyped values count as skipped. (`ai` is what the first links, to /find, called the tool.) */
export function parseAnswers(params: URLSearchParams): FinderAnswers {
  const answers: FinderAnswers = {}
  const make = MAKE_OPTIONS.find((o) => o.id === params.get('make'))
  const tool = TOOL_BY_SLUG.get(params.get('tool') ?? params.get('ai') ?? '')
  const time = TIME_OPTIONS.find((o) => o.id === params.get('time'))
  if (make) answers.make = make.id
  if (tool) answers.tool = tool
  if (time) answers.time = time.id
  return answers
}

/** The address's parameters with these answers in them, and everything else as it was. */
export function withAnswers(params: URLSearchParams, answers: FinderAnswers): URLSearchParams {
  const next = new URLSearchParams(params)
  for (const name of FINDER_PARAMS) next.delete(name)
  if (answers.make) next.set('make', answers.make)
  if (answers.tool) next.set('tool', slug(answers.tool))
  if (answers.time) next.set('time', answers.time)
  return next
}

export const hasAnswers = (answers: FinderAnswers) => Boolean(answers.make || answers.tool || answers.time)

/** "image or video, Midjourney, quick" */
export function describeAnswers({ make, tool, time }: FinderAnswers): string {
  return [make && MAKE_BY_ID[make].noun, tool, time && TIME_BY_ID[time].label.toLowerCase()].filter(Boolean).join(', ')
}

/* ---------------------------------------------------------------- what fits */

/** A prompt marked "Any chatbot" works with each of these; someone with "any chatbot" can use a prompt for any of them. */
const ANY_CHATBOT: Tool = 'Any chatbot'
const CHATBOTS: ReadonlySet<string> = new Set<Tool>(['ChatGPT', 'Claude', 'Gemini', 'Grok', 'DeepSeek', 'Perplexity', ANY_CHATBOT])

const isKind = (prompt: Prompt, make: MakeId | undefined) => !make || MAKE_BY_ID[make].types.includes(prompt.type)

export function worksWith(prompt: Pick<Prompt, 'tools'>, tool: string | undefined): boolean {
  if (!tool || prompt.tools.includes(tool)) return true
  if (tool === ANY_CHATBOT) return prompt.tools.some((t) => CHATBOTS.has(t))
  return CHATBOTS.has(tool) && prompt.tools.includes(ANY_CHATBOT)
}

const hasTime = (prompt: Prompt, time: TimeId | undefined) => !time || timeOf(prompt) === time

export const fits = (prompt: Prompt, { make, tool, time }: FinderAnswers) => isKind(prompt, make) && worksWith(prompt, tool) && hasTime(prompt, time)

/** The list to filter: the admin's picks if only those are wanted, the type's own when the first answer is one type, else All. */
export function feedOf({ make }: FinderAnswers, type: TypeFilter, choice = false): FeedScope {
  if (choice) return 'choice'
  if (!make) return type
  const { types } = MAKE_BY_ID[make]
  return types.length === 1 ? types[0]! : 'all'
}

/**
 * The prompts that fit, and those of the right kind that miss only the tool or the time (fewest misses first). Both
 * keep the order they came in: the feed's. `type`: the chosen type chip, for a list that has other types too (the
 * admin's picks); the finder's first answer takes its place.
 */
export function sift(prompts: readonly Prompt[], answers: FinderAnswers, type: TypeFilter = 'all'): { fitting: Prompt[]; close: Prompt[] } {
  const groups: [Prompt[], Prompt[], Prompt[]] = [[], [], []]
  for (const prompt of prompts) {
    if (!isKind(prompt, answers.make)) continue
    if (!answers.make && type !== 'all' && prompt.type !== type) continue
    const misses = Number(!worksWith(prompt, answers.tool)) + Number(!hasTime(prompt, answers.time))
    groups[misses as 0 | 1 | 2].push(prompt)
  }
  const [fitting, one, two] = groups
  return { fitting, close: [...one, ...two] }
}

/** What a close prompt does instead: "Made for Flux and Midjourney", "Medium". */
export function differences(prompt: Prompt, answers: FinderAnswers): string[] {
  const found: string[] = []
  if (!worksWith(prompt, answers.tool)) {
    found.push(prompt.tools.length ? `Made for ${prompt.tools.slice(0, 2).join(' and ')}` : 'Names no tool')
  }
  if (!hasTime(prompt, answers.time)) found.push(TIME_BY_ID[timeOf(prompt)].label)
  return found
}

/** The tools these prompts name, most used first. Only tools the site knows, so each can be in the address. */
export function toolsIn(prompts: readonly Prompt[]): string[] {
  const uses = new Map<string, number>()
  for (const prompt of prompts) for (const tool of new Set(prompt.tools)) uses.set(tool, (uses.get(tool) ?? 0) + 1)
  return TOOLS.filter((tool) => uses.has(tool)).sort((a, b) => (uses.get(b) ?? 0) - (uses.get(a) ?? 0))
}

/* ---------------------------------------------------------------- surprise me */

const SURPRISE_POOL = 10

/** One of the best underrated prompts this browser doesn't know yet. `candidates`: the Underrated feed, best first. */
export function pickSurprise(candidates: readonly Prompt[], known: ReadonlySet<string>, random: () => number = Math.random): Prompt | null {
  const fresh = candidates.filter((prompt) => !known.has(prompt.id))
  const pool = (fresh.length ? fresh : candidates).slice(0, SURPRISE_POOL)
  return pool[Math.floor(random() * pool.length)] ?? null
}
