/** Made-up skills and credits for the tests. */
import type { CreditDetail } from '../../src/contract/credit.ts'
import type { CurationItem, Prompt, SkillDetail } from '../../src/lib/api/types.ts'

export const COMMIT = '77d64dece8814f88d1371940a96e0dd80ac1ebe4'

export function credit(extra: Partial<CreditDetail> = {}): CreditDetail {
  return {
    authors: [{ name: 'ann', url: 'https://github.com/ann' }],
    sourceUrl: `https://github.com/ann/things/blob/${COMMIT}/skills/one/SKILL.md`,
    license: 'MIT',
    licenseUrl: `https://github.com/ann/things/blob/${COMMIT}/LICENSE`,
    changes: 'The whole file, word for word.',
    notice: 'MIT License\n\nCopyright (c) 2026 Ann\n\nPermission is hereby granted <free of charge>.',
    ...extra,
  }
}

let next = 0

export function skill(extra: Partial<SkillDetail> = {}): SkillDetail {
  next += 1
  const name = extra.name ?? `skill-${next}`
  return {
    id: `S${String(next).padStart(9, '0')}`,
    slug: name,
    name,
    type: 'coding',
    whatItDoes: `Does what ${name} does.`,
    command: `npx skills add ann/${name}`,
    author: { handle: 'underrated', displayName: 'Underrated Prompts' },
    credit: credit(),
    adminChoice: true,
    publishedAt: '2026-11-20T00:00:00.000Z',
    stats: { impressions: 120, used: 7 },
    body: `---\nname: ${name}\n---\n\n# ${name}\n\nRead {{this}} <first>.\n`,
    install: [{ label: 'With the skills CLI', command: `npx skills add ann/${name}` }],
    caveats: [],
    ...extra,
  }
}

export const curationItem = (item: Prompt | SkillDetail): CurationItem => ({
  kind: 'name' in item ? 'skill' : 'prompt',
  id: item.id,
  slug: item.slug,
  title: 'name' in item ? item.name : item.title,
  type: item.type,
  author: item.author,
  adminChoice: item.adminChoice === true,
  credit: item.credit ?? null,
  publishedAt: item.publishedAt,
})
