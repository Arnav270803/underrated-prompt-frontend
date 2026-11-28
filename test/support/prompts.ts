/** Made-up prompts for the tests. */
import type { Prompt, PromptType } from '../../src/lib/api/types.ts'

let next = 0

export interface PromptInput {
  id?: string
  title?: string
  type?: PromptType
  tools?: string[]
  tags?: string[]
  variables?: string[]
  image?: boolean
  sample?: string
  publishedAt?: string
  stats?: [likes: number, copies: number, used: number]
}

export function prompt(input: PromptInput = {}): Prompt {
  next += 1
  const id = input.id ?? `P${String(next).padStart(9, '0')}`
  const [likes, copies, used] = input.stats ?? [0, 0, 0]
  return {
    id,
    slug: `prompt-${next}`,
    title: input.title ?? `Prompt ${next}`,
    type: input.type ?? 'writing',
    whatItDoes: 'Does a thing for a test.',
    body: 'A prompt long enough to be real.',
    variables: input.variables ?? [],
    tools: input.tools ?? ['ChatGPT'],
    tags: input.tags ?? [],
    images: input.image ? [{ url: '/x.webp', width: 10, height: 10, role: 'result', alt: '' }] : [],
    sampleOutput: input.sample,
    author: { handle: 'tester', displayName: 'Tester' },
    publishedAt: input.publishedAt ?? '2026-11-01T00:00:00.000Z',
    stats: { likes, copies, impressions: used * 10, used },
  }
}

export const ids = (prompts: Prompt[]) => prompts.map((p) => p.id)
