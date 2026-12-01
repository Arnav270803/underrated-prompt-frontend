/** Demo skills, made up for the demo like everything else in it. (The real ones come from the backend.) */
import type { CreditDetail } from '../../../contract/credit'
import type { PromptType, SkillDetail } from '../types'

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 3_600_000).toISOString()

/** Somebody else's work, posted by the site's own account. Nobody real. */
export const DEMO_CREDIT: CreditDetail = {
  authors: [{ name: 'sam-example', url: 'https://example.com/sam-example' }],
  sourceUrl: 'https://example.com/sam-example/skills',
  license: 'MIT',
  licenseUrl: 'https://example.com/sam-example/skills/LICENSE',
  changes: 'The whole file, word for word.',
  notice: 'MIT License\n\nCopyright (c) 2026 Sam Example\n\n(The rest of the licence would follow here.)',
}

interface SeedInput extends Pick<SkillDetail, 'id' | 'name' | 'whatItDoes' | 'body' | 'install'> {
  type: PromptType
  days: number
  stats: [used: number, impressions: number]
  extra?: Partial<SkillDetail>
}

function skill({ id, name, type, whatItDoes, body, install, days, stats: [used, impressions], extra }: SeedInput): SkillDetail {
  return {
    id,
    slug: name,
    name,
    type,
    whatItDoes,
    command: install.find((step) => step.command)?.command,
    author: { handle: 'underrated', displayName: 'Underrated Prompts' },
    credit: DEMO_CREDIT,
    adminChoice: true,
    publishedAt: daysAgo(days),
    stats: { used, impressions },
    body: `---\nname: ${name}\ndescription: ${whatItDoes}\n---\n\n${body}\n`,
    install,
    caveats: [],
    ...extra,
  }
}

const cli = (name: string) => ({ label: 'With the skills CLI', command: `npx skills add sam-example/skills --skill ${name}` })

export const SEED_SKILLS: SkillDetail[] = [
  skill({
    id: 'Sk1Rn7Tq4w',
    name: 'release-notes',
    type: 'coding',
    whatItDoes: 'Turns the pull requests merged since the last tag into release notes people read',
    body: `# Release notes

## When to use this

The user asks for release notes, a changelog entry, or "what changed since the last version".

## Steps

1. Find the last tag, and the pull requests merged after it.
2. Group them: new, better, fixed. Leave out what only the team cares about.
3. Write one line each, from the reader's side: what they can do now.
4. Show the draft before you write any file.`,
    install: [
      cli('release-notes'),
      { label: 'In Claude Code', command: '/plugin marketplace add sam-example/skills\n/plugin install release-notes@sam-example' },
    ],
    days: 2,
    stats: [64, 910],
    extra: { requirements: 'Git, and the GitHub CLI (gh) signed in.', caveats: ['It reads your pull requests. It writes nothing until you say yes.'] },
  }),
  skill({
    id: 'Sk2Vb9Lc8d',
    name: 'storyboard-first',
    type: 'video',
    whatItDoes: 'Plans a short video as a storyboard, shot by shot, before anything is generated',
    body: `# Storyboard first

Ask for the story in one sentence. Then draft six to ten shots, each with a frame, a move and a length. Check them with the user before you write a single video prompt.`,
    install: [cli('storyboard-first')],
    days: 5,
    stats: [41, 780],
    extra: {
      images: [
        { url: '/mock/aerial-coast.webp', width: 532, height: 368, role: 'result', alt: 'The first shot of a storyboard: a coast from above' },
        { url: '/mock/golden-mountain.webp', width: 534, height: 384, role: 'result', alt: 'The last shot: a mountain in the evening sun' },
      ],
    },
  }),
  skill({
    id: 'Sk3Hd5Pm2x',
    name: 'reading-group',
    type: 'learning',
    whatItDoes: 'Reads a long text with you: a question for every section, and a recap at the end',
    body: `# Reading group

Split the text into sections. After each one, ask one open question and wait. Never summarise ahead of the reader. End with what they said, not with what you think.`,
    install: [{ label: 'By hand', text: 'Copy the reading-group folder into your agent’s skills folder.' }],
    days: 9,
    stats: [12, 260],
    extra: { language: 'English and Spanish', adminChoice: undefined },
  }),
  skill({
    id: 'Sk4Zw3Gk6y',
    name: 'alt-text',
    type: 'image',
    whatItDoes: 'Writes short alt texts for every picture in a folder, in the voice of the page they are on',
    body: `# Alt text

Look at each picture. Say what matters on the page it is for, in at most fifteen words. Decoration gets an empty alt text.`,
    install: [cli('alt-text')],
    days: 12,
    stats: [22, 415],
  }),
]
