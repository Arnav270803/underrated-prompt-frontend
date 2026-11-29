/**
 * Skills: their addresses, and the list's filter. The list is one small file, so filtering and searching it happens
 * here, over all of it. Pure: tested by test/skills.test.ts (`npm test`).
 */
import { PROMPT_TYPES } from '../contract/catalog.ts'
import type { PromptType, Skill, TypeFilter } from './api/types'
import { creditText } from './credit.ts'

export const skillPath = ({ id, slug }: Pick<Skill, 'id' | 'slug'>) => `/skills/${slug}-${id}`

/* ---------------------------------------------------------------- the list's filter, in its address */

export interface SkillFilter {
  type: TypeFilter
  /** Only what the admin picked. */
  choice: boolean
}

const TYPES: readonly string[] = PROMPT_TYPES

/** Anything unknown or mistyped is no filter. */
export function parseSkillFilter(params: URLSearchParams): SkillFilter {
  const type = params.get('type') ?? ''
  return { type: TYPES.includes(type) ? (type as PromptType) : 'all', choice: params.get('choice') === '1' }
}

/** The address's parameters with this filter in them, and everything else as it was. */
export function withSkillFilter(params: URLSearchParams, { type, choice }: SkillFilter): URLSearchParams {
  const next = new URLSearchParams(params)
  if (type === 'all') next.delete('type')
  else next.set('type', type)
  if (choice) next.set('choice', '1')
  else next.delete('choice')
  return next
}

/** "/skills?type=coding&choice=1" */
export function skillsAddress(filter: Partial<SkillFilter>): string {
  const search = withSkillFilter(new URLSearchParams(), { type: 'all', choice: false, ...filter }).toString()
  return search ? `/skills?${search}` : '/skills'
}

/** The skills that fit, in the order they came in. */
export function skillsIn(skills: readonly Skill[], { type, choice }: SkillFilter): Skill[] {
  return skills.filter((skill) => (type === 'all' || skill.type === type) && (!choice || skill.adminChoice))
}

/** How many skills each category has (of those the admin picked, if only they are shown). */
export function countByType(skills: readonly Skill[], choice = false): Record<TypeFilter, number> {
  const counts = Object.fromEntries(['all', ...PROMPT_TYPES].map((type) => [type, 0])) as Record<TypeFilter, number>
  for (const skill of skillsIn(skills, { type: 'all', choice })) {
    counts.all += 1
    counts[skill.type] += 1
  }
  return counts
}

/* ---------------------------------------------------------------- search, and more of the same kind */

/** Skills that have every word of the query somewhere; those with one in their name first. */
export function searchSkills(skills: readonly Skill[], query: string, { type, choice }: SkillFilter = { type: 'all', choice: false }): Skill[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const scored = skillsIn(skills, { type, choice }).flatMap((skill) => {
    const name = skill.name.toLowerCase()
    const text = [name, skill.whatItDoes, skill.type, skill.language, skill.author.handle, skill.author.displayName, creditText(skill.credit), 'skill']
      .join(' ')
      .toLowerCase()
    if (!words.every((word) => text.includes(word))) return []
    return [{ skill, named: words.filter((word) => name.includes(word)).length }]
  })
  return scored.sort((a, b) => b.named - a.named).map(({ skill }) => skill)
}

/** Others of its kind first, then the rest, as the list has them. */
export function moreSkills(current: Pick<Skill, 'id' | 'type'>, skills: readonly Skill[], limit: number): Skill[] {
  const others = skills.filter(({ id }) => id !== current.id)
  return [...others.filter(({ type }) => type === current.type), ...others.filter(({ type }) => type !== current.type)].slice(0, limit)
}

/* ---------------------------------------------------------------- a command */

/** What a card shows of what there is to copy: its first line, and whether there's more. */
export function firstLine(command: string): { line: string; more: boolean } {
  const [line = '', ...rest] = command.trim().split('\n')
  return { line, more: rest.length > 0 }
}
