/** Credits, Admin choice and skills as people see them: the app's own components and routes, rendered. */
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { type ComponentType, createElement as h } from 'react'
import type { FeedScope, Prompt, SkillDetail, SortKey } from '../src/lib/api/types.ts'
import { buttonsIn, cardsIn, type Data, linksIn, mainOf, openApp, signedInAs, textOf } from './support/app.ts'
import { prompt } from './support/prompts.ts'
import { COMMIT, credit, curationItem, skill } from './support/skills.ts'

let app: Awaited<ReturnType<typeof openApp>>
before(async () => {
  app = await openApp()
})
after(async () => {
  await app.close()
})

const BADGE = 'Admin choice'
const times = (text: string, part: string) => text.split(part).length - 1
const titles = (html: string) => cardsIn(html).map((card) => card.title)
const pressed = (html: string) => buttonsIn(html).flatMap(({ text, on }) => (on === 'true' ? [text] : []))

/** Made by somebody else, posted by the site's account, picked by the admin. */
const pick = (extra: Partial<Prompt> = {}): Prompt => ({
  ...prompt(),
  author: { handle: 'underrated', displayName: 'Underrated Prompts' },
  credit: credit(),
  adminChoice: true,
  ...extra,
})

const feed = (scope: FeedScope, items: Prompt[], sort: SortKey = 'popular'): Data[number] => [
  ['feed', sort, scope],
  { pages: [{ items, nextPage: null, total: items.length, generatedAt: '2026-11-29T00:00:00.000Z' }], pageParams: [1] },
]

/* ---------------------------------------------------------------- cards */

describe('a card', () => {
  type CardProps = { prompt: Prompt; rank?: number; inert?: boolean }
  const card = async (props: CardProps) => {
    const { PromptCard } = await app.load<{ PromptCard: ComponentType<CardProps> }>('/src/components/prompt/PromptCard.tsx')
    return app.render(h(PromptCard, props))
  }
  const image = { url: '/1.webp', width: 10, height: 10, role: 'result' as const, alt: '' }

  it('has the Admin choice badge, whatever it shows, and only then', async () => {
    const shows: Array<Partial<Prompt>> = [
      {},
      { images: [image] },
      { images: [image, { ...image, url: '/2.webp', role: 'input' }] },
      { sampleOutput: '```ts a.ts\nconst a = 1\n```' },
      { sampleOutput: '- [x] One\n- [x] Two' },
      { sampleOutput: '# Heading\nText' },
    ]
    for (const extra of shows) {
      assert.equal(times(textOf(await card({ prompt: pick(extra) })), BADGE), 1, JSON.stringify(extra))
      assert.equal(times(textOf(await card({ prompt: { ...prompt(), ...extra } })), BADGE), 0)
    }
  })

  it('has its rank beside the badge', async () => {
    for (const extra of [{}, { images: [image] }]) {
      const text = textOf(await card({ prompt: pick(extra), rank: 3 }))
      assert.match(text, /#3 Admin choice/)
    }
  })

  it('names who made it: the creator here, or whoever it is credited to', async () => {
    const own = linksIn(await card({ prompt: prompt() }))
    assert.deepEqual(own.at(-1), { href: '/u/tester', text: '@tester', target: '', rel: '' })

    const html = await card({ prompt: pick({ credit: credit({ authors: [{ name: 'ann', url: 'https://github.com/ann' }, { name: 'Ben' }] }) }) })
    assert.deepEqual(linksIn(html).at(-1), {
      href: 'https://github.com/ann',
      text: '@ann +1',
      target: '_blank',
      rel: 'noopener noreferrer',
    })
    assert.doesNotMatch(html, /href="\/u\//)
    assert.match(html, /title="Originally by @ann and Ben in ann\/things on GitHub, MIT licence\. Posted by @underrated"/)
  })

  it('an author without a link is just a name', async () => {
    const html = await card({ prompt: pick({ credit: { authors: [{ name: 'Ben Camp' }] } }) })
    assert.match(textOf(html), /Ben Camp/)
    assert.equal(linksIn(html).length, 1)
  })

  it('in a preview leads nowhere', async () => {
    assert.deepEqual(linksIn(await card({ prompt: pick(), inert: true })), [])
  })
})

/* ---------------------------------------------------------------- a prompt's page */

describe("a prompt's page", () => {
  const open = (item: Prompt, data: Data = []) => app.open(`/p/${item.slug}-${item.id}`, [[['prompt', item.id], item], [['related', item.id], []], ...data])

  it('credits whoever made it, on its provenance tag: the exact source, the licence and its notice', async () => {
    const item = pick({ credit: credit({ sourceUrl: `https://github.com/ann/things/blob/${COMMIT}/prompts/one.md`, changes: 'Word for word.' }) })
    const html = mainOf(await open(item))
    const text = textOf(html)
    assert.ok(text.includes('No. P000000001 · MIT flip for provenance') || /No\. \S+ · MIT flip for provenance/.test(text), text)
    assert.ok(text.includes('Written by @ann Published in ann/things on GitHub · prompts/ one.md @ 77d64de'), text)
    assert.ok(text.includes('Curated by Underrated Prompts @underrated ·'), text)
    assert.ok(text.includes('Word for word. View source MIT licence Licence notice'), text)
    assert.ok(text.includes('Permission is hereby granted <free of charge>.'), text)
    const links = linksIn(html)
    const leads = (label: string) => links.find((link) => link.text === label)
    assert.equal(leads('@ann')?.href, 'https://github.com/ann')
    assert.equal(leads('ann/things')?.href, 'https://github.com/ann/things')
    for (const label of ['prompts/ one.md @ 77d64de', 'View source']) {
      assert.deepEqual(leads(label), { href: item.credit!.sourceUrl, text: label, target: '_blank', rel: 'noopener noreferrer' })
    }
    assert.equal(leads('MIT licence')?.href, item.credit!.licenseUrl)
    assert.equal(leads('Underrated Prompts')?.href, '/u/underrated')
    // The old byline is gone from the header.
    assert.doesNotMatch(text, /Originally by|View the source|From prompts/)
    // It isn't the poster's: no pass of theirs.
    assert.doesNotMatch(html, /Made by Underrated Prompts|in total/)
  })

  it('has the badge, which leads to the others', async () => {
    const links = linksIn(mainOf(await open(pick())))
    assert.deepEqual(
      links.filter((link) => link.text === BADGE).map((link) => link.href),
      ['/?choice=1'],
    )
  })

  it('a credit with nothing but a name is a whole one', async () => {
    const text = textOf(mainOf(await open(pick({ credit: { authors: [{ name: 'Ben Camp' }] } }))))
    assert.ok(text.includes('Written by Ben Camp Curated by Underrated Prompts @underrated'), text)
    assert.doesNotMatch(text, /View source|Licence notice/)
  })

  it('has the text once, whoever made it', async () => {
    for (const item of [pick(), prompt()]) {
      const text = textOf(mainOf(await open(item)))
      assert.equal(times(text, item.body), 1)
    }
  })

  it("a creator's own prompt has their pass, and neither badge nor credit", async () => {
    const item = prompt()
    const profile = { handle: 'tester', displayName: 'Tester', bio: 'Tests.', links: [], joinedAt: '2026-10-01T00:00:00.000Z' }
    const totals = { prompts: 1, likes: 0, copies: 0, impressions: 0, used: 0 }
    const page = { profile, prompts: [item], skills: [], totals, makes: [], badges: [] }
    const html = mainOf(await open(item, [[['creator', 'tester'], page]]))
    assert.match(html, /aria-label="Made by Tester"/)
    assert.match(textOf(html), /1 prompt in total/)
    // Their tag: who posted it, and what their page knows about them; no credit.
    assert.match(textOf(html), /Posted by Tester @tester · .+? 1 prompt · here since Oct 2026/)
    assert.doesNotMatch(textOf(html), /Admin choice|Written by|Curated by/)
  })

  it("a creator's own prompt that the admin picked has their pass and the badge", async () => {
    const html = mainOf(await open({ ...prompt(), adminChoice: true }))
    assert.match(html, /aria-label="Made by Tester"/)
    assert.equal(times(textOf(html), BADGE), 1)
  })

  it('has one "⋯" for everybody (a prompt can be reported), and the admin\'s controls behind it, not on the page', async () => {
    const controls = (html: string) => buttonsIn(mainOf(html)).flatMap(({ text }) => (/Admin choice|credit|Take down|Delete|Report/.test(text) ? [text] : []))
    const more = (html: string) => buttonsIn(mainOf(html)).filter(({ text }) => text === 'More actions').length
    const item = pick()
    for (const who of [null, 'creator', 'admin'] as const) {
      const html = await signedInAs(who, async (me) => open(item, me))
      assert.equal(more(html), 1, String(who))
      assert.deepEqual(controls(html), [], String(who))
    }
  })
})

/* ---------------------------------------------------------------- browsing Admin choice */

describe('browsing Admin choice', () => {
  const picked = [pick({ title: 'Picked image', type: 'image' }), pick({ title: 'Picked code', type: 'coding' })]
  const own = { ...prompt({ title: 'Somebody’s own' }), type: 'image' as const }
  const data = [feed('all', [own, ...picked]), feed('image', [own, picked[0]!]), feed('choice', picked)]

  it('All keeps everything, with the badge on what was picked', async () => {
    const html = mainOf(await app.open('/', data))
    assert.deepEqual(pressed(html), ['All'])
    assert.deepEqual(titles(html), ['Somebody’s own', 'Picked image', 'Picked code'])
    assert.deepEqual(
      cardsIn(html).map((card) => times(textOf(card.html), BADGE)),
      [0, 1, 1],
    )
  })

  it('a type keeps everything of it', async () => {
    const html = mainOf(await app.open('/?type=image', data))
    assert.deepEqual(pressed(html), ['Image'])
    assert.deepEqual(titles(html), ['Somebody’s own', 'Picked image'])
  })

  it('the chip leaves only what was picked', async () => {
    const html = mainOf(await app.open('/?choice=1', data))
    // (The admin's chip twice: in the row on phones and tablets, beside the finder on wide screens; CSS shows one.)
    assert.deepEqual(pressed(html), ['All', BADGE, BADGE])
    assert.deepEqual(titles(html), ['Picked image', 'Picked code'])
    assert.match(textOf(html), /2 prompts picked by the admin, with credit to whoever made them/)
  })

  it('together with a type, what was picked of it', async () => {
    const html = mainOf(await app.open('/?choice=1&type=coding', data))
    assert.deepEqual(pressed(html), ['Coding', BADGE, BADGE])
    assert.deepEqual(titles(html), ['Picked code'])
    const none = textOf(mainOf(await app.open('/?choice=1&type=fun', data)))
    assert.match(none, /No fun prompts among the admin's picks/)
  })

  it('and with the finder', async () => {
    const html = mainOf(await app.open('/?choice=1&make=image', data))
    assert.deepEqual(titles(html), ['Picked image'])
    assert.match(textOf(html), /1 prompt: Admin choice, image or video/)
  })

  it('with nothing picked says so', async () => {
    assert.match(textOf(mainOf(await app.open('/?choice=1', [feed('choice', [])]))), /No Admin choice yet/)
  })
})

/* ---------------------------------------------------------------- skills */

describe('the Skills page', () => {
  const skills = [
    skill({ name: 'logo-design', type: 'image', whatItDoes: 'Designs a logo.' }),
    skill({ name: 'bug-hunt', type: 'coding', command: '/plugin marketplace add ann/x\n/plugin install bug-hunt@x', language: 'Chinese' }),
    skill({ name: 'by-hand', type: 'coding', command: undefined, adminChoice: undefined }),
  ]
  const data: Data = [[['skills'], skills]]

  it('is where /skills leads, and no placeholder any more', async () => {
    assert.equal(app.routeOf('/skills')?.path, 'skills')
    const text = textOf(await app.open('/skills', data))
    assert.doesNotMatch(text, /Coming next|come right after/)
  })

  it('lists every skill: what it does, its kind, its command, its author, its badge', async () => {
    const html = mainOf(await app.open('/skills', data))
    assert.deepEqual(titles(html), ['logo-design', 'bug-hunt', 'by-hand'])
    const [logo, bugs, hand] = cardsIn(html).map((card) => ({ text: textOf(card.html), links: linksIn(card.html), buttons: buttonsIn(card.html) }))
    assert.ok(logo!.text.startsWith('Image Admin choice logo-design Designs a logo. npx skills add ann/logo-design @ann'), logo!.text)
    assert.deepEqual(logo!.links.map((link) => link.href), [`/skills/logo-design-${skills[0]!.id}`, 'https://github.com/ann'])
    assert.deepEqual(logo!.buttons.map((button) => button.text), ['Copy install'])
    // A command of two lines: the first of them. Another language: named.
    assert.match(bugs!.text, /^Coding · Chinese Admin choice bug-hunt .* \/plugin marketplace add ann\/x … @ann/)
    // Nothing to copy, and not the admin's pick. Its numbers, small, end every card.
    assert.deepEqual(hand!.buttons, [])
    assert.match(hand!.text, /Copied by hand: its page says how @ann Impressions 120 People used 7$/)
    assert.deepEqual(hand!.links.map((link) => link.href), [`/skills/by-hand-${skills[2]!.id}`, 'https://github.com/ann'])
    assert.doesNotMatch(hand!.text, /Admin choice/)
  })

  it('has All and every category, with how many there are', async () => {
    const chips = buttonsIn(mainOf(await app.open('/skills', data))).filter((button) => / \d+$/.test(button.text))
    assert.deepEqual(
      chips.map((chip) => chip.text),
      ['All 3', 'Image 1', 'Video 0', 'Writing 0', 'Coding 2', 'Audio 0', 'Learning 0', 'Business 0', 'Productivity 0', 'Fun 0', 'Other 0'],
    )
    assert.deepEqual(chips.filter((chip) => chip.on === 'true').map((chip) => chip.text), ['All 3'])
  })

  it('filters by category and by Admin choice, from its address', async () => {
    const at = async (address: string) => mainOf(await app.open(address, data))
    assert.deepEqual(titles(await at('/skills?type=coding')), ['bug-hunt', 'by-hand'])
    assert.deepEqual(titles(await at('/skills?choice=1')), ['logo-design', 'bug-hunt'])
    const both = await at('/skills?type=coding&choice=1')
    assert.deepEqual(titles(both), ['bug-hunt'])
    assert.deepEqual(pressed(both), [BADGE, 'Coding 1'])
    assert.match(textOf(await at('/skills?type=fun')), /No fun skills yet.*Show all skills/)
    assert.match(textOf(await at('/skills?type=fun&choice=1')), /No fun skills among the admin's picks/)
  })

  it('needs no sign-in, and with no skills says so', async () => {
    assert.match(textOf(mainOf(await app.open('/skills', [[['skills'], []]]))), /No skills yet/)
  })
})

describe("a skill's page", () => {
  const item = skill({
    name: 'logo-design',
    type: 'image',
    language: 'Chinese',
    whatItDoes: 'Designs a logo.',
    command: 'npx skills add ann/things',
    install: [
      { label: 'With the skills CLI', command: 'npx skills add ann/things' },
      { label: 'By hand', text: 'Copy the folder.' },
    ],
    requirements: 'Python 3.8+',
    caveats: ['Vector logos only.', 'In Chinese.'],
  })
  const others = [skill({ name: 'another-one', type: 'image' }), skill({ name: 'bug-hunt' })]
  const open = (one: SkillDetail, data: Data = []) =>
    app.open(`/skills/${one.slug}-${one.id}`, [[['skill', one.id], one], [['skills'], [others[1]!, one, others[0]!]], ...data])

  it('is where /skills/<name>-<id> leads, whatever is in the name', () => {
    for (const name of ['logo-design', 'a-b-c', 'x']) assert.equal(app.routeOf(`/skills/${name}-${item.id}`)?.path, 'skills/:slug')
  })

  it('says what it is, what it does and what to know', async () => {
    const html = mainOf(await open(item))
    const text = textOf(html)
    assert.match(html, /<h1[^>]*>logo-design<\/h1>/)
    assert.ok(text.includes('Back to skills Image generation Admin choice Chinese Added'), text)
    assert.ok(text.includes('logo-design Designs a logo.'), text)
    assert.ok(text.includes('Good to know Vector logos only. In Chinese.'), text)
    assert.ok(text.includes('120 Impressions 7 People used') || text.includes('Impressions 120 People used 7'), text)
    const links = linksIn(html)
    assert.equal(links.find((link) => link.text === BADGE)?.href, '/skills?choice=1')
    assert.equal(links.find((link) => link.text === 'Image generation')?.href, '/skills?type=image')
  })

  it('has every way to install it, with what to copy', async () => {
    const html = mainOf(await open(item))
    const text = textOf(html)
    assert.ok(text.includes('With the skills CLI npx skills add ann/things By hand Copy the folder. Needs: Python 3.8+'), text)
    const buttons = buttonsIn(html).map((button) => button.text)
    for (const label of ['Copy install', 'Copy: With the skills CLI', 'Copy']) assert.ok(buttons.includes(label), label)
  })

  it('credits its author and links the exact source, on its provenance tag', async () => {
    const html = mainOf(await open(item))
    const text = textOf(html)
    assert.ok(text.includes('Written by @ann Published in ann/things on GitHub · skills/one/ SKILL.md @ 77d64de'), text)
    assert.ok(text.includes('The whole file, word for word.'), text)
    const source = linksIn(html).filter((link) => link.href === item.credit!.sourceUrl)
    assert.deepEqual(
      source.map((link) => link.text),
      ['skills/one/ SKILL.md @ 77d64de', 'View source'],
    )
    assert.ok(source.every((link) => link.rel === 'noopener noreferrer'))
  })

  it('has all of its text, as it is', async () => {
    const html = mainOf(await open(item))
    const box = /<section[^>]*aria-labelledby="skill-text".*?<\/section>/s.exec(html)![0]
    assert.ok(textOf(box).includes('--- name: logo-design --- # logo-design Read {{this}} <first>.'), textOf(box))
  })

  it('then others, of its kind first', async () => {
    assert.deepEqual(titles(mainOf(await open(item))), ['another-one', 'bug-hunt'])
  })

  it('a skill without a credit names who posted it', async () => {
    const html = mainOf(await open(skill({ credit: undefined, adminChoice: undefined })))
    assert.match(textOf(html), /Curated by Underrated Prompts @underrated/)
    assert.doesNotMatch(textOf(html.split('More skills')[0]!), /Written by|Admin choice/)
  })

  it('has "⋯" for the admin only (nobody else has anything to do behind it), and no control on the page itself', async () => {
    const controls = (html: string) => buttonsIn(mainOf(html)).flatMap(({ text }) => (/Admin choice|credit|Take down|Delete/.test(text) ? [text] : []))
    const more = (html: string) => buttonsIn(mainOf(html)).filter(({ text }) => text === 'More actions').length
    const creator = await signedInAs('creator', async (me) => open(item, me))
    assert.equal(more(creator), 0)
    const admin = await signedInAs('admin', async (me) => open(item, me))
    assert.equal(more(admin), 1)
    assert.deepEqual([...controls(creator), ...controls(admin)], [])
  })
})

describe("the site's own account", () => {
  it('lists the skills it posted under its prompts', async () => {
    const profile = { handle: 'underrated', displayName: 'Underrated Prompts', bio: '', links: [], joinedAt: '2026-11-29T00:00:00.000Z' }
    const totals = { prompts: 1, likes: 0, copies: 0, impressions: 0, used: 0 }
    const page = { profile, prompts: [pick({ title: 'A prompt' })], skills: [skill({ name: 'a-skill' })], totals, makes: [], badges: [] }
    const html = mainOf(await app.open('/u/underrated', [[['creator', 'underrated'], page]]))
    assert.deepEqual(titles(html), ['A prompt', 'a-skill'])
    assert.match(textOf(html), /Prompts .* Skills /)
  })
})

/* ---------------------------------------------------------------- the admin's list */

describe("the admin's list", () => {
  it('is a tab of the admin page', async () => {
    const html = await signedInAs('admin', (me) => app.open('/admin', [...me, [['admin-queue'], []], [['admin-reports'], []]]))
    assert.deepEqual(
      buttonsIn(mainOf(html)).map((button) => button.text),
      ['Waiting for review', 'Reports', 'Admin choice', 'Photos', 'Visitors'],
    )
  })

  it('shows visitors by source and who comes back', async () => {
    const { VisitorsPanel } = await app.load<{ VisitorsPanel: ComponentType }>('/src/components/admin/VisitorsPanel.tsx')
    const daily = Array.from({ length: 14 }, (_, i) => ({ day: `2026-11-${String(i + 1).padStart(2, '0')}`, newVisitors: i === 13 ? 2 : 0, returning: i === 13 ? 1 : 0 }))
    const report = {
      today: '2026-11-14',
      tracked: 5,
      bySource: [
        { source: 'taaft', allTime: 3, last7d: 2, new7d: 3 },
        { source: 'direct', allTime: 2, last7d: 1, new7d: 0 },
      ],
      returning: { allTime: 4, last7d: 1 },
      daily,
    }
    const text = textOf(app.render(h(VisitorsPanel), [[['admin-visitors'], report]]))
    assert.match(text, /Visitors tracked 5/)
    assert.match(text, /Returning, all time 4/)
    assert.match(text, /Returning, last 7 days 1/)
    assert.match(text, /taaft 3 2 3 direct 2 1 0/)
    assert.match(text, /1 returning · 2 new/)
  })

  it('switches the flag and edits the credit of prompts and skills alike', async () => {
    const { ChoicePanel } = await app.load<{ ChoicePanel: ComponentType }>('/src/components/admin/ChoicePanel.tsx')
    const items = [pick({ title: 'A prompt' }), skill({ name: 'a-skill', adminChoice: undefined }), { ...prompt({ title: 'Not yet' }) }].map(curationItem)
    const html = app.render(h(ChoicePanel), [[['admin-choice', ''], items]])
    const rows = [...html.matchAll(/<li\b.*?<\/li>/gs)].map(([row]) => ({
      text: textOf(row),
      link: linksIn(row)[0]?.href,
      buttons: buttonsIn(row).map(({ text, on }) => (on ? `${text} (${on})` : text)),
    }))
    assert.equal(rows.length, 3)
    assert.match(rows[0]!.text, /^Writing prompt Admin choice A prompt Originally by @ann in ann\/things on GitHub, MIT licence/)
    assert.deepEqual(rows[0]!.buttons, ['Admin choice: on (true)', 'Edit credit', 'Add images', 'Take down', 'Delete'])
    assert.equal(rows[1]!.link, `/skills/a-skill-${items[1]!.id}`)
    assert.deepEqual(rows[1]!.buttons, ['Make it Admin choice (false)', 'Edit credit', 'Add images', 'Take down', 'Delete'])
    assert.match(rows[2]!.text, /By @tester, no credit/)
    assert.deepEqual(rows[2]!.buttons, ['Make it Admin choice (false)', 'Add credit', 'Add images', 'Take down', 'Delete'])
  })
})
