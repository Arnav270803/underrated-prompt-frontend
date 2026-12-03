/**
 * The provenance tag on a prompt's and a skill's page: what each of its sides says (src/lib/provenance.ts), that nothing
 * the old byline said is lost, and how it turns over (components/detail/ProvenanceTag.tsx).
 */
import './support/dom.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, afterEach, before, describe, it } from 'node:test'
import { act, type ComponentType, createElement as h } from 'react'
import { licenseLabel } from '../src/contract/credit.ts'
import type { CreatorPage, ItemKind, Prompt, SkillDetail } from '../src/lib/api/types.ts'
import { formatMonth } from '../src/lib/format.ts'
import {
  authorFaces,
  creatorFacts,
  frontLine,
  githubAvatar,
  githubHandle,
  initials,
  MAX_FACES,
  provenance,
  publishedIn,
  SITE_HANDLE,
  type TagSource,
  toneOf,
} from '../src/lib/provenance.ts'
import { type Data, textOf } from './support/app.ts'
import { blend, contrast, parseHex } from './support/contrast.ts'
import { prompt } from './support/prompts.ts'
import { all, button, click, nameOf, openScreen, press } from './support/screen.ts'
import { COMMIT, credit, skill } from './support/skills.ts'

const SITE = { handle: SITE_HANDLE, displayName: 'Underrated Prompts' }
const ASHA = { handle: 'asha', displayName: 'Asha Verma' }
const AT = '2026-11-29T10:00:00.000Z'
const source = (extra: Partial<TagSource> = {}): TagSource => ({ id: 'E9vDHtzyTP', author: SITE, credit: credit(), publishedAt: AT, ...extra })
const page = (extra: Partial<CreatorPage['profile']> = {}, prompts = 3): Pick<CreatorPage, 'profile' | 'totals'> => ({
  profile: { ...ASHA, bio: '', links: [], joinedAt: '2026-10-14T09:00:00.000Z', ...extra },
  totals: { prompts, likes: 0, copies: 0, impressions: 0, used: 0 },
})

/* ---------------------------------------------------------------- what it says */

describe('the front of the tag', () => {
  it('has the faces of whoever wrote it, from GitHub, its number and its licence, short', () => {
    const { front } = provenance(source())
    assert.deepEqual(front.faces, [{ name: 'ann', src: 'https://github.com/ann.png?size=64', initials: 'A', tone: toneOf('ann') }])
    assert.equal(front.more, 0)
    assert.equal(frontLine(front), 'No. E9vDHtzyTP · MIT')
    const others = ['Apache-2.0', 'CC0-1.0', 'CC-BY-4.0', 'CC-BY-SA-4.0'].map((license) => frontLine(provenance(source({ credit: credit({ license }) })).front))
    assert.deepEqual(others, ['No. E9vDHtzyTP · Apache 2.0', 'No. E9vDHtzyTP · CC0', 'No. E9vDHtzyTP · CC BY 4.0', 'No. E9vDHtzyTP · CC BY-SA 4.0'])
    assert.equal(frontLine(provenance(source({ credit: credit({ license: undefined }) })).front), 'No. E9vDHtzyTP')
  })

  it('has initials for an author with no GitHub account', () => {
    const { faces } = authorFaces([{ name: 'Ben Camp' }, { name: 'cy', url: 'https://x.com/cy' }, { name: 'Dee', url: 'https://github.com/dee-codes' }])
    assert.deepEqual(
      faces.map(({ initials, src }) => [initials, src]),
      [
        ['BC', undefined],
        ['C', undefined],
        ['D', 'https://github.com/dee-codes.png?size=64'],
      ],
    )
  })

  it(`shows ${MAX_FACES} faces at most: with more people, one fewer and "+N"`, () => {
    const people = (count: number) => Array.from({ length: count }, (_, i) => ({ name: `p${i}`, url: `https://github.com/p${i}` }))
    assert.deepEqual([4, 5, 9].map((count) => [authorFaces(people(count)).faces.length, authorFaces(people(count)).more]), [
      [4, 0],
      [3, 2],
      [3, 6],
    ])
  })

  it("of a creator's own work has their picture, or their initials, and no licence", () => {
    assert.deepEqual(provenance(source({ author: ASHA, credit: undefined })).front, {
      faces: [{ name: 'Asha Verma', initials: 'AV', tone: toneOf('Asha Verma') }],
      more: 0,
      number: 'No. E9vDHtzyTP',
    })
    const pictured = provenance(source({ author: { ...ASHA, avatarUrl: '/img/avatars/a/1.webp' }, credit: undefined }))
    assert.equal(pictured.front.faces[0]!.src, '/img/avatars/a/1.webp')
    // Their page, once it has been read, knows best: its name and its picture (or none).
    const known = provenance(source({ author: { ...ASHA, avatarUrl: '/img/avatars/a/1.webp' }, credit: undefined }), page({ displayName: 'Asha V.', avatarUrl: null }))
    assert.deepEqual(known.front.faces, [{ name: 'Asha V.', initials: 'AV', tone: toneOf('Asha V.') }])
    assert.equal(known.back.poster.name, 'Asha V.')
  })
})

describe('the people on it', () => {
  it('are known by their GitHub account only when the link is one', () => {
    assert.equal(githubHandle('https://github.com/the-OAI'), 'the-OAI')
    assert.equal(githubHandle('https://www.github.com/ann/'), 'ann')
    for (const url of ['https://github.com/ann/things', 'https://gitlab.com/ann', 'https://github.com/', 'github.com/ann', undefined]) {
      assert.equal(githubHandle(url), undefined, String(url))
    }
    assert.equal(githubAvatar('ann'), 'https://github.com/ann.png?size=64')
  })

  it('have initials: the first and the last word', () => {
    assert.deepEqual(['Ben Camp', 'msingh-openai', 'the-OAI', 'danielmiessler', '@f', 'Matthew Alexander Manuel', 'éa_b', '', '--'].map(initials), [
      'BC',
      'MO',
      'TO',
      'D',
      'F',
      'MM',
      'ÉB',
      '?',
      '?',
    ])
  })

  it('have the same tone wherever they are', () => {
    assert.equal(toneOf('Ben Camp'), toneOf('ben camp'))
    assert.ok(['a', 'b', 'c', 'd', 'e', 'f'].every((name) => toneOf(name) >= 0 && toneOf(name) < 5))
  })
})

describe('the back of the tag', () => {
  it('says who wrote it, where it was published and who brought it here', () => {
    const { back } = provenance(source({ credit: credit({ authors: [{ name: 'ann', url: 'https://github.com/ann' }, { name: 'Ben Camp' }] }) }))
    assert.deepEqual(back.written, [{ label: '@ann', url: 'https://github.com/ann' }, { label: 'Ben Camp' }])
    assert.deepEqual(back.published, {
      where: 'ann/things',
      whereUrl: 'https://github.com/ann/things',
      site: 'GitHub',
      path: 'skills/one/SKILL.md',
      ref: '77d64de',
      url: `https://github.com/ann/things/blob/${COMMIT}/skills/one/SKILL.md`,
    })
    assert.deepEqual(back.poster, { verb: 'Curated by', name: 'Underrated Prompts', handle: 'underrated', at: AT })
  })

  it('names any source: a repository, a branch, a site', () => {
    assert.deepEqual(publishedIn('https://github.com/ann/things'), { where: 'ann/things', whereUrl: 'https://github.com/ann/things', site: 'GitHub', url: 'https://github.com/ann/things' })
    assert.equal(publishedIn('https://github.com/ann/things/tree/main')?.ref, 'main')
    assert.deepEqual(publishedIn('https://www.example.org/prompts/one'), { where: 'example.org', whereUrl: 'https://www.example.org/prompts/one', url: 'https://www.example.org/prompts/one' })
    assert.equal(publishedIn('not an address'), undefined)
    assert.equal(publishedIn(undefined), undefined)
  })

  it('is posted by anybody but the site itself, which curates', () => {
    assert.equal(provenance(source({ author: ASHA })).back.poster.verb, 'Posted by')
    assert.equal(provenance(source()).back.poster.verb, 'Curated by')
  })

  it('has the licence by its name, its text, and its notice', () => {
    const { back } = provenance(source())
    assert.deepEqual(back.license, { label: 'MIT licence', url: credit().licenseUrl })
    assert.equal(back.notice, credit().notice)
    assert.deepEqual(provenance(source({ credit: credit({ licenseUrl: undefined }) })).back.license, { label: 'MIT licence' })
    assert.deepEqual(provenance(source({ credit: credit({ license: undefined }) })).back.license, { label: 'Licence', url: credit().licenseUrl })
    assert.equal(provenance(source({ credit: credit({ license: undefined, licenseUrl: undefined }) })).back.license, undefined)
  })

  it("of a creator's own work: who posted it, when, and what their page knows of them", () => {
    assert.deepEqual(provenance(source({ author: ASHA, credit: undefined })).back, { poster: { verb: 'Posted by', name: 'Asha Verma', handle: 'asha', at: AT } })
    assert.equal(provenance(source({ author: ASHA, credit: undefined }), page()).back.note, `3 prompts · here since ${formatMonth('2026-10-14T09:00:00.000Z')}`)
    assert.equal(creatorFacts(page({}, 1)), '1 prompt · here since Oct 2026')
    assert.equal(creatorFacts(page({}, 0)), 'here since Oct 2026')
  })

  it('keeps every field of a credit: nothing the old byline said is lost', () => {
    const whole = credit({ authors: [{ name: 'ann', url: 'https://github.com/ann' }, { name: 'Ben Camp' }] })
    const { front, back } = provenance(source({ credit: whole }))
    const said = JSON.stringify({ front, back })
    for (const author of whole.authors) {
      assert.ok(said.includes(author.name), author.name)
      if (author.url) assert.ok(said.includes(author.url), author.url)
    }
    for (const value of [whole.sourceUrl!, whole.licenseUrl!, whole.changes!, whole.notice!, licenseLabel(whole.license!), 'ann/things', 'GitHub', 'skills/one/SKILL.md', '77d64de', SITE.displayName, SITE.handle, AT]) {
      assert.ok(said.includes(JSON.stringify(value).slice(1, -1)), value)
    }
  })
})

/* ---------------------------------------------------------------- what it looks like */

describe('the paper', () => {
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
  const block = css.slice(css.indexOf('.prov {'))
  const token = (name: string) => parseHex(new RegExp(`--${name}: (#[0-9a-f]{6});`).exec(block)![1]!)

  it('has text that reads on it: 4.5:1 or more, at both ends of its shading', () => {
    // (The faint grain over it is #5c452b at 7 % at most, where it is darkest.)
    const alpha = Number(/feColorMatrix values='0 0 0 0 \.36 0 0 0 0 \.27 0 0 0 0 \.17 0 0 0 (\.\d+) 0'/.exec(css)![1])
    assert.ok(alpha <= 0.07)
    const grained = blend(parseHex('#5c452b'), alpha, token('paper-2'))
    for (const [name, surface] of [['paper', token('paper')], ['paper-2', token('paper-2')], ['grain', grained]] as const) {
      for (const text of ['paper-ink', 'paper-muted', 'paper-quiet', 'paper-accent']) {
        const ratio = contrast(token(text), surface)
        assert.ok(ratio >= 4.5, `${text} on ${name}: ${ratio.toFixed(2)}`)
      }
    }
  })

  it('has its own typewriter, from here, and its shadow and string follow the page', () => {
    assert.match(css, /font-family: "Courier Prime";\s*src: url\("\.\/assets\/fonts\/courier-prime-400\.woff2"\) format\("woff2"\);/)
    assert.ok(readFileSync(new URL('../src/assets/fonts/courier-prime-400.woff2', import.meta.url)).length < 20_000)
    assert.match(readFileSync(new URL('../src/assets/fonts/OFL-courier-prime.txt', import.meta.url), 'utf8'), /Courier Prime Project Authors[\s\S]*SIL OPEN FONT LICENSE Version 1\.1/)
    assert.match(block, /--string: light-dark\(/)
    assert.match(block, /--shadow-far: light-dark\(/)
  })

  it('hides the side that is down for good, from half way: an engine that draws a turned card flat shows no mirror', () => {
    assert.match(block, /\.prov\[data-side="front"\] \.prov-side--back,\s*\.prov\[data-side="back"\] \.prov-side--front \{\s*opacity: 0;\s*visibility: hidden;\s*transition:\s*opacity 0s linear var\(--half\),\s*visibility 0s linear var\(--half\);/)
    // The side that comes up is there at once (it takes the focus), and clear from half way.
    assert.match(block, /\.prov-side \{[^}]*transition:\s*opacity 0s linear var\(--half\),\s*visibility 0s;/)
  })

  it('crossfades where less motion is asked for: nothing turns', () => {
    const reduced = block.slice(block.indexOf('@media (prefers-reduced-motion: reduce)'))
    assert.match(reduced, /\.prov\[data-side="back"\] \.prov-card,\s*\.prov-side--back \{\s*transform: none;/)
    assert.match(reduced, /opacity 0\.22s ease/)
  })

  it('lets the GitHub faces through the site’s content policy', () => {
    const config = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8')
    assert.match(config, /const images = \[.*'https:\/\/github\.com', 'https:\/\/avatars\.githubusercontent\.com'\]/)
  })
})

/* ---------------------------------------------------------------- on a page */

let app: Awaited<ReturnType<typeof openScreen>>
let Tag: ComponentType<{ item: TagSource; creator?: CreatorPage }>
before(async () => {
  app = await openScreen()
  Tag = (await app.load<{ ProvenanceTag: typeof Tag }>('/src/components/detail/ProvenanceTag.tsx')).ProvenanceTag
})
after(async () => {
  await app.close()
})
afterEach(() => app.leave())

const tag = () => all('.prov')[0]!
/** What a screen reader calls it: its text, without what is hidden from it. */
function spoken(element: Element): string {
  const copy = element.cloneNode(true) as Element
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove()
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim()
}
/** Text as it reads, with no space where the page has none. */
const read = (element: Element) => (element.textContent ?? '').replace(/\s+/g, ' ').trim()
const toggle = () => all<HTMLButtonElement>('.prov-hit')[0]!
const backGroup = () => all('[role="group"][aria-label="Provenance"]')[0]!
const flipBack = () => button('flip back')
const sides = () => all('.prov-side').map((side) => side.hasAttribute('inert'))

describe('the tag, turned over', () => {
  it('is a real button that says so, with what it opens', async () => {
    await app.show(h(Tag, { item: source() }))
    const front = toggle()
    assert.equal(front.tagName, 'BUTTON')
    assert.equal(front.getAttribute('type'), 'button')
    assert.equal(spoken(front), 'No. E9vDHtzyTP · MIT flip for provenance')
    assert.equal(front.getAttribute('aria-controls'), backGroup().id)
    assert.equal(front.getAttribute('aria-expanded'), 'false')
    // The front is up; the back can't be reached until it is turned.
    assert.equal(tag().dataset.side, 'front')
    assert.deepEqual(sides(), [false, true])
  })

  it('turns to the back and again to the front: aria-expanded, which side is reachable, and the focus', async () => {
    await app.show(h(Tag, { item: source() }))
    await click(toggle())
    assert.equal(tag().dataset.side, 'back')
    assert.deepEqual(sides(), [true, false])
    assert.equal(toggle().getAttribute('aria-expanded'), 'true')
    assert.equal(flipBack().getAttribute('aria-expanded'), 'true')
    assert.equal(flipBack().getAttribute('aria-controls'), backGroup().id)
    // What was pressed went away with its side: the focus is on the side that came up.
    assert.equal(document.activeElement, backGroup())

    await click(flipBack())
    assert.equal(tag().dataset.side, 'front')
    assert.deepEqual(sides(), [false, true])
    assert.equal(toggle().getAttribute('aria-expanded'), 'false')
    assert.equal(document.activeElement, toggle())
  })

  it('turns back with Escape, or a click on its paper (not on a link)', async () => {
    await app.show(h(Tag, { item: source() }))
    await click(toggle())
    assert.equal(await press('Escape'), false)
    assert.equal(tag().dataset.side, 'front')

    await click(toggle())
    const link = all('a', backGroup())[0]!
    link.addEventListener('click', (event) => event.preventDefault())
    await click(link)
    assert.equal(tag().dataset.side, 'back')
    await click(all('.prov-step', backGroup())[0]!)
    assert.equal(tag().dataset.side, 'front')
  })

  it('has, on its back, every field of the credit, the links that go with them, and the notice, closed until asked for', async () => {
    const whole = credit({ authors: [{ name: 'ann', url: 'https://github.com/ann' }, { name: 'Ben Camp' }] })
    await app.show(h(Tag, { item: source({ credit: whole }) }))
    const text = textOf(backGroup().innerHTML)
    assert.deepEqual(
      all('.prov-step', backGroup()).map(read),
      ['Written by @ann and Ben Camp', 'Published in ann/things on GitHub · skills/one/SKILL.md @ 77d64de', `Curated by Underrated Prompts @underrated · ${read(all('time', backGroup())[0]!)}`],
    )
    for (const part of [
      'Written by @ann and Ben Camp',
      'Curated by Underrated Prompts @underrated ·',
      'The whole file, word for word.',
      'View source MIT licence Licence notice',
      'Permission is hereby granted <free of charge>.',
    ]) {
      assert.ok(text.includes(part), `${part}\n in: ${text}`)
    }
    const away = 'noopener noreferrer'
    assert.deepEqual(
      all<HTMLAnchorElement>('a', backGroup()).map((link) => [nameOf(link), link.getAttribute('href'), link.getAttribute('rel')]),
      [
        ['@ann', 'https://github.com/ann', away],
        ['ann/things', 'https://github.com/ann/things', away],
        ['skills/one/SKILL.md @ 77d64de', whole.sourceUrl, away],
        ['Underrated Prompts', '/u/underrated', null],
        ['View source', whole.sourceUrl, away],
        ['MIT licence', whole.licenseUrl, away],
      ],
    )
    const time = all('time', backGroup())[0]!
    assert.equal(time.getAttribute('dateTime'), AT)

    const open = button('Licence notice')
    const notice = document.getElementById(open.getAttribute('aria-controls')!)!
    assert.ok(backGroup().contains(notice))
    assert.deepEqual([open.getAttribute('aria-expanded'), notice.hidden], ['false', true])
    await click(toggle())
    await click(open)
    assert.deepEqual([open.getAttribute('aria-expanded'), notice.hidden], ['true', false])
    // Opening the notice doesn't turn the tag.
    assert.equal(tag().dataset.side, 'back')
  })

  it('without a source, a licence or a notice has nothing to view or open', async () => {
    await app.show(h(Tag, { item: source({ credit: { authors: [{ name: 'Ben Camp' }] } }) }))
    assert.equal(textOf(backGroup().innerHTML).replace(/ · .*/, ''), 'Written by Ben Camp Curated by Underrated Prompts @underrated')
    assert.deepEqual(all('a', backGroup()).map(nameOf), ['Underrated Prompts'])
    assert.equal(all('button', backGroup()).length, 0)
    assert.equal(spoken(toggle()), 'No. E9vDHtzyTP flip for provenance')
  })

  it('has initials where a face does not load', async () => {
    await app.show(h(Tag, { item: source({ credit: credit({ authors: [{ name: 'msingh-openai', url: 'https://github.com/msingh-openai' }, { name: 'Ben Camp' }] }) }) }))
    const faces = () => all('.prov-avatar', toggle()).map((face) => (face.tagName === 'IMG' ? face.getAttribute('src') : face.textContent))
    assert.deepEqual(faces(), ['https://github.com/msingh-openai.png?size=64', 'BC'])
    const img = all<HTMLImageElement>('img', toggle())[0]!
    assert.deepEqual([img.getAttribute('loading'), img.getAttribute('alt'), img.getAttribute('referrerpolicy')], ['lazy', '', 'no-referrer'])
    await act(async () => void img.dispatchEvent(new Event('error')))
    assert.deepEqual(faces(), ['MO', 'BC'])
  })

  it('breaks a repository after its slash, a path after each of its', async () => {
    await app.show(h(Tag, { item: source() }))
    const [repo, file] = all('a', backGroup()).slice(1, 3)
    // (Inside what may not break, the break after a slash is allowed: see the old byline's Repo.)
    assert.equal(repo!.innerHTML, '<span class="whitespace-nowrap">ann/<wbr class="whitespace-normal">things</span>')
    assert.match(file!.innerHTML, /^<span class="prov-folders"><span class="whitespace-nowrap">skills\/<wbr class="whitespace-normal">one\/<wbr class="whitespace-normal"><\/span><\/span>SKILL\.md</)
  })
})

/* ---------------------------------------------------------------- the pages */

const KINDS = ['prompt', 'skill'] as const
const tester = { handle: 'tester', displayName: 'Tester' }
const profile = { handle: 'tester', displayName: 'Tester', bio: 'Tests.', links: [], joinedAt: '2026-10-01T00:00:00.000Z' }
const item = (kind: ItemKind, extra: Partial<Prompt & SkillDetail> = {}): Prompt | SkillDetail =>
  kind === 'prompt' ? { ...prompt(), ...(extra as Partial<Prompt>) } : skill({ author: tester, ...(extra as Partial<SkillDetail>) })
const openPage = (kind: ItemKind, one: Prompt | SkillDetail, data: Data = []) =>
  app.open(`${kind === 'prompt' ? '/p' : '/skills'}/${one.slug}-${one.id}`, [
    ...(kind === 'prompt' ? ([[['prompt', one.id], one], [['related', one.id], []]] as Data) : ([[['skill', one.id], one], [['skills'], [one]]] as Data)),
    [['creator', 'tester'], { profile, prompts: [], skills: [], totals: { prompts: 3, likes: 0, copies: 0, impressions: 0, used: 0 }, makes: [], badges: [] }],
    ...data,
  ])

describe('on both pages', () => {
  for (const kind of KINDS) {
    it(`of a ${kind}, the tag is in the header, after what it does, and the old byline is gone`, async () => {
      const one = item(kind, { credit: credit(), author: SITE })
      await openPage(kind, one)
      const header = all('main header')[0]!
      assert.equal(all('.prov', header).length, 1)
      assert.equal(all('h1', header)[0]!.nextElementSibling!.nextElementSibling, tag())
      const text = textOf(header.innerHTML)
      for (const gone of ['Originally by', 'From skills/one/SKILL.md at', 'View the source']) assert.ok(!text.includes(gone), gone)
      assert.equal(all('[role="group"][aria-label="Credit"]').length, 0)
      assert.equal(spoken(toggle()), `No. ${one.id} · MIT flip for provenance`)
    })

    it(`of a ${kind} by its creator: their initials and number on the front, who posted it on the back`, async () => {
      const one = item(kind, { credit: undefined, author: tester })
      await openPage(kind, one)
      assert.deepEqual(all('.prov-avatar', toggle()).map((face) => face.textContent), ['T'])
      assert.equal(spoken(toggle()), `No. ${one.id} flip for provenance`)
      const text = textOf(backGroup().innerHTML)
      assert.match(text, /^Posted by Tester @tester · /)
      // Only a prompt's page reads its creator's page.
      if (kind === 'prompt') assert.match(text, /3 prompts · here since Oct 2026$/)
      assert.deepEqual(all('a', backGroup()).map((link) => link.getAttribute('href')), ['/u/tester'])
    })
  }
})
