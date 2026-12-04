/** A prompt's page and a skill's page: how they are put together, and how a credit reads on them. */
import './support/dom.ts'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, afterEach, before, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import { authorList, type CreditDetail, licenseLabel, sourceLabel } from '../src/contract/credit.ts'
import type { ItemKind, Prompt, SkillDetail } from '../src/lib/api/types.ts'
import { tiedDashes, titleSize } from '../src/lib/titles.ts'
import { type Data, textOf } from './support/app.ts'
import { prompt } from './support/prompts.ts'
import { all, button, click, nameOf, openScreen } from './support/screen.ts'
import { COMMIT, credit, skill } from './support/skills.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
let app: Awaited<ReturnType<typeof openScreen>>
before(async () => {
  app = await openScreen()
})
after(async () => {
  await app.close()
})
afterEach(() => app.leave())

const KINDS = ['prompt', 'skill'] as const
const author = { handle: 'tester', displayName: 'Tester' }
const profile = { handle: 'tester', displayName: 'Tester', bio: 'Tests.', links: [], joinedAt: '2026-10-01T00:00:00.000Z' }
const totals = { prompts: 3, likes: 0, copies: 0, impressions: 0, used: 0 }

function item(kind: ItemKind, extra: Partial<Prompt & SkillDetail> = {}): Prompt | SkillDetail {
  return kind === 'prompt' ? { ...prompt(), ...(extra as Partial<Prompt>) } : skill({ author, ...(extra as Partial<SkillDetail>) })
}
const open = (kind: ItemKind, one: Prompt | SkillDetail, data: Data = []) =>
  app.open(`${kind === 'prompt' ? '/p' : '/skills'}/${one.slug}-${one.id}`, [
    ...(kind === 'prompt' ? ([[['prompt', one.id], one], [['related', one.id], []]] as Data) : ([[['skill', one.id], one], [['skills'], [one]]] as Data)),
    [['creator', 'tester'], { profile, prompts: [], skills: [], totals, makes: [], badges: [] }],
    ...data,
  ])
const main = () => document.querySelector('main')!
const texts = (selector: string) => all(selector, main()).map((element) => textOf(element.innerHTML))
/** The provenance tag's back: everything it says. */
const provenance = () => all('[role="group"][aria-label="Provenance"]', main())[0]
/** Text as it reads, with no space where the page has none. */
const said = (element: Element) => (element.textContent ?? '').replace(/\s+/g, ' ').trim()

/* ---------------------------------------------------------------- the masthead */

describe('a title', () => {
  it('is set the larger the shorter it is, and no word of it is too long for a phone', () => {
    assert.deepEqual(['asd-ste100', 'anatomy', 'logo-design', 'SKILL'].map(titleSize), ['xl', 'xl', 'xl', 'xl'])
    assert.deepEqual(['Improve writing: clarity, grammar and style', 'marketing-content-writer'].map(titleSize), ['lg', 'lg'])
    assert.equal(titleSize('Turn any product photo into a moody studio shot with one light'), 'md')
    assert.equal(titleSize('A title that goes on '.repeat(6)), 'sm')
    // Sixteen letters in one go are too wide for the largest size, thirty for any but the smallest.
    assert.equal(titleSize('internationalise'), 'lg')
    assert.equal(titleSize('antidisestablishmentarianism'), 'sm')
    assert.equal(titleSize(''), 'xl')
  })

  it('has no line that starts with a dash', () => {
    assert.equal(tiedDashes('Unit tests — complete – and ready'), 'Unit tests\u00a0— complete\u00a0– and ready')
    assert.equal(tiedDashes('before-after, 1–3'), 'before-after, 1–3')
  })

  for (const kind of KINDS) {
    it(`of a ${kind} is the page's one h1, in the serif; what it does follows it`, async () => {
      const one = item(kind)
      await open(kind, one)
      const headings = all('h1', document)
      assert.equal(headings.length, 1)
      assert.equal(headings[0]!.textContent, 'title' in one ? one.title : one.name)
      assert.match(headings[0]!.className, /\bfont-serif\b/)
      assert.equal(headings[0]!.nextElementSibling!.textContent, one.whatItDoes)
    })

    it(`of a ${kind} has its kind, the pick and the date above it, as words that lead somewhere`, async () => {
      const one = item(kind, { adminChoice: true })
      await open(kind, one)
      const header = all('header', main())[0]!
      const links = all<HTMLAnchorElement>('a', header).map((link) => [nameOf(link), link.getAttribute('href')])
      const list = kind === 'prompt' ? '/' : '/skills'
      assert.deepEqual(links.slice(0, 2), [
        [kind === 'prompt' ? 'Writing & content' : 'Coding & technical', `${list}?type=${one.type}`],
        ['Admin choice', `${list}?choice=1`],
      ])
      assert.match(textOf(header.firstElementChild!.innerHTML), kind === 'prompt' ? /Published .+$/ : /Added .+$/)
      // Words, not pills.
      assert.ok(!/rounded-full|bg-accent/.test(header.firstElementChild!.innerHTML))
    })
  }
})

/* ---------------------------------------------------------------- the byline */

describe('the provenance tag', () => {
  const cases: Record<string, CreditDetail> = {
    'everything there is': credit(),
    'several authors': credit({ authors: [{ name: 'ann', url: 'https://github.com/ann' }, { name: 'Ben' }, { name: 'cy', url: 'https://github.com/cy' }] }),
    'a site that is not GitHub': credit({ sourceUrl: 'https://example.org/prompts/one', license: 'CC0-1.0' }),
    'no licence': credit({ license: undefined, licenseUrl: undefined, notice: undefined }),
    'no source': credit({ sourceUrl: undefined }),
    'a name': { authors: [{ name: 'Ben Camp' }] },
  }
  for (const kind of KINDS) {
    for (const [what, whose] of Object.entries(cases)) {
      it(`on a ${kind}, ${what}: says on its back all that the link previews say`, async () => {
        await open(kind, item(kind, { credit: whose }))
        const back = said(provenance()!)
        // The link previews' byline: "Originally by @ann · ann/things on GitHub · MIT licence".
        assert.ok(back.includes(`Written by ${authorList(whose.authors)}`), back)
        const where = sourceLabel(whose.sourceUrl)
        if (where) assert.ok(back.includes(where), `${where} in ${back}`)
        if (whose.license) assert.ok(back.includes(licenseLabel(whose.license)), back)
        // Whoever posted it here: somebody who isn't the site's own account posts, rather than curates.
        assert.ok(back.includes('Posted by Tester @tester'), back)
        // None of it is in the header's text any more: it is all on the tag.
        assert.equal(all('[role="group"][aria-label="Credit"]', main()).length, 0)
      })
    }

    it(`on a ${kind}, leads to the author, the repository, the exact file and the licence, all off the site`, async () => {
      const whose = credit()
      await open(kind, item(kind, { credit: whose }))
      const links = all<HTMLAnchorElement>('a', provenance()!).map((link) => [said(link), link.getAttribute('href'), link.getAttribute('rel')])
      const away = 'noopener noreferrer'
      assert.deepEqual(links, [
        ['@ann', 'https://github.com/ann', away],
        ['ann/things', 'https://github.com/ann/things', away],
        ['skills/one/SKILL.md @ 77d64de', whose.sourceUrl, away],
        [author.displayName, `/u/${author.handle}`, null],
        ['View source', whose.sourceUrl, away],
        ['MIT licence', whose.licenseUrl, away],
      ])
    })

    it(`on a ${kind}, keeps the licence notice in the page, closed until it is asked for`, async () => {
      await open(kind, item(kind, { credit: credit() }))
      const toggle = button('Licence notice')
      const notice = document.getElementById(toggle.getAttribute('aria-controls')!)!
      assert.match(notice.textContent!, /Permission is hereby granted <free of charge>\./)
      assert.deepEqual([toggle.getAttribute('aria-expanded'), notice.hasAttribute('hidden')], ['false', true])
      await click(toggle)
      assert.deepEqual([toggle.getAttribute('aria-expanded'), notice.hasAttribute('hidden')], ['true', false])
      await click(toggle)
      assert.deepEqual([toggle.getAttribute('aria-expanded'), notice.hasAttribute('hidden')], ['false', true])
    })
  }

  it('without a notice has nothing to open, without a source nothing to view', async () => {
    await open('prompt', item('prompt', { credit: { authors: [{ name: 'Ben Camp' }] }, author: { handle: 'underrated', displayName: 'Underrated Prompts' } }))
    assert.match(textOf(provenance()!.innerHTML), /^Written by Ben Camp Curated by Underrated Prompts @underrated · \S/)
    assert.equal(all('button', provenance()!).length, 0)
  })

  it('breaks "owner/name" after the slash only, unless a part of it is too long for a phone', async () => {
    await open('prompt', item('prompt', { credit: credit() }))
    const repo = all('a', provenance()!).find((link) => said(link) === 'ann/things')!
    assert.match(repo.innerHTML, /^<span class="whitespace-nowrap">ann\/<wbr class="whitespace-normal">things<\/span>$/)
    // Too long for that: wherever it has to.
    const long = credit({ sourceUrl: `https://github.com/ann/${'x'.repeat(40)}/blob/${COMMIT}/a.md` })
    await open('prompt', item('prompt', { credit: long }))
    assert.ok(!/whitespace-nowrap/.test(all('a', provenance()!).find((link) => said(link).startsWith('ann/x'))!.innerHTML))
  })

  it("of a creator's own prompt names them, with what their page knows, and their pass is further down", async () => {
    await open('prompt', item('prompt'))
    assert.match(said(provenance()!), /^Posted by Tester @tester · .+3 prompts · here since Oct 2026$/)
    const pass = all('section[aria-label="Made by Tester"]', main())
    assert.equal(pass.length, 1)
    const order = (element: Element) => [...main().querySelectorAll('*')].indexOf(element)
    assert.ok(order(pass[0]!) > order(all('#the-prompt', main())[0]!))
  })

  it("of a creator's own skill names them", async () => {
    await open('skill', item('skill', { credit: undefined }))
    assert.match(said(provenance()!), /^Posted by Tester @tester · /)
  })
})

describe('how a source is named', () => {
  it('a repository on GitHub, or the site', () => {
    assert.equal(sourceLabel(`https://github.com/ann/things/blob/${COMMIT}/x.md`), 'ann/things on GitHub')
    assert.equal(sourceLabel('https://github.com/ann'), 'GitHub')
    assert.equal(sourceLabel('https://www.example.org/x'), 'example.org')
    assert.equal(sourceLabel(undefined), null)
  })
})

/* ---------------------------------------------------------------- the rest of it */

describe('the rail', () => {
  /** The rail's numbers (hidden on a phone), and the same under what is copied (only on a phone). */
  const numbers = () => {
    const [rail, phone] = all('dl', main())
    return { rail: rail!, phone: phone!, of: (list: Element) => all('dl > div', list).map((stat) => textOf(stat.innerHTML)) }
  }

  it('of a prompt has its three numbers, small, then what to do with it; reporting it is behind "⋯"', async () => {
    await open('prompt', { ...prompt({ stats: [4, 2, 12] }) })
    const { rail, phone, of } = numbers()
    assert.deepEqual(of(rail), ['Impressions 120', 'People used 12', 'Copies 2'])
    // Quiet: small signs and small numbers, no serif; the whole of each in its tooltip.
    assert.ok(all('dd', rail).every((number) => !/\bfont-serif\b/.test(number.className)))
    assert.match(rail.className, /text-\[13px\]/)
    assert.deepEqual(all('dl > div', rail).map((stat) => stat.getAttribute('title')), ['Impressions: 120', 'People used: 12', 'Copies: 2'])
    const buttons = all('button', rail.parentElement!).map(nameOf)
    assert.deepEqual(buttons, ['Like (4 likes)', 'Save “Prompt ' + /Prompt (\d+)/.exec(main().textContent!)![1] + '”', 'Share'])
    // On a phone the numbers are after the prompt, not in the rail.
    assert.match(rail.className, /max-sm:hidden/)
    assert.match(phone.className, /sm:hidden/)
    assert.deepEqual(of(phone), of(rail))
    assert.ok(all('section', main())[0]!.compareDocumentPosition(phone) & Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('of a skill has its two, and sharing', async () => {
    await open('skill', item('skill'))
    const { rail, phone, of } = numbers()
    assert.deepEqual(of(rail), ['Impressions 120', 'People used 7'])
    assert.deepEqual(of(phone), ['Impressions 120', 'People used 7'])
    assert.deepEqual(all('button', rail.parentElement!).map(nameOf), ['Share'])
  })

  it('has "⋯" beside the way back, and on a phone that row comes first, then the pictures', async () => {
    await open('prompt', prompt({ image: true }))
    const more = button('More actions')
    const row = more.closest('div.flex')!
    assert.equal(row.firstElementChild!.textContent, 'Back to prompts')
    assert.match(row.className, /max-sm:order-\[-2\]/)
    assert.match(main().querySelector('[class*="max-sm:order-[-1]"]')!.outerHTML, /<img|role="slider"|Enlarge/)
  })
})

describe('the sections', () => {
  it('of a prompt: the prompt with its button, then whatever else it has', async () => {
    const one = { ...prompt({ sample: '# A heading\nA text.', variables: ['x'], tags: ['one', 'two'] }), body: 'Say {{x}} a hundred times.', tips: 'Say it slowly.', settings: '--ar 3:2', videoUrl: 'https://example.com/video' }
    await open('prompt', one)
    assert.deepEqual(texts('h2').slice(0, 4), ['The prompt', 'Sample output', 'Tips', 'Settings used'])
    assert.ok(all('h2', main()).every((heading) => /\bfont-serif\b/.test(heading.className)))
    const text = textOf(main().innerHTML)
    for (const part of ['26 characters · 1 blank Copy prompt', 'Fill in the blanks x', 'Watch the result example.com', '#one #two']) assert.ok(text.includes(part), part)
  })

  it('of a skill: what to know, how to install it, its text', async () => {
    const one = item('skill', { caveats: ['Only this one.'], requirements: 'Python' })
    await open('skill', one)
    assert.deepEqual(texts('h2').slice(0, 3), ['Good to know', 'Install', 'SKILL.md'])
    const text = textOf(main().innerHTML)
    assert.ok(text.includes('Good to know Only this one. Install Copy install'), text)
    assert.ok(text.includes('Needs: Python'), text)
    assert.ok(all('button', main()).some((b) => nameOf(b) === 'Copy: With the skills CLI'))
  })

  it('several things to know are a list', async () => {
    await open('skill', item('skill', { caveats: ['One.', 'Two.'] }))
    const box = all('section[aria-labelledby="caveats"]', main())[0]!
    assert.deepEqual(all('li', box).map((entry) => entry.textContent), ['One.', 'Two.'])
  })
})

describe('the serif', () => {
  const sources = (dir: string): string[] =>
    readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
      const path = `${dir}/${entry.name}`
      return entry.isDirectory() ? sources(path) : /\.tsx?$/.test(entry.name) ? [path] : []
    })
  const read = (path: string) => readFileSync(join(root, path), 'utf8')

  it('is for titles: the detail pages, the cards, the name; not for numbers any more', () => {
    const used = sources('src').filter((path) => /\bfont-serif\b/.test(read(path)))
    assert.deepEqual(used.sort(), [
      'src/components/brand/Logo.tsx',
      'src/components/detail/parts.tsx',
      'src/components/feed/Hero.tsx',
      'src/components/prompt/PromptGridSkeleton.tsx',
      'src/components/skill/SkillCard.tsx',
      'src/pages/PromptPage.tsx',
      'src/pages/SkillPage.tsx',
    ])
    // Every page has some: asked for as the app starts, and as a detail page's code comes.
    const asked = sources('src').filter((path) => /\bpreloadSerif\(\)/.test(read(path)))
    assert.deepEqual(asked.sort(), ['src/components/layout/AppShell.tsx', 'src/pages/PromptPage.tsx', 'src/pages/SkillPage.tsx'])
  })

  it('has an italic of its own for one word, "Prompts": only its letters, a few KB, swapped in', () => {
    const css = read('src/index.css')
    const face = /@font-face \{\s*font-family: "Instrument Serif";[^}]*font-style: italic;[^}]*\}/s.exec(css)![0]
    assert.match(face, /url\("\.\/assets\/fonts\/instrument-serif-italic-prompts\.woff"\) format\("woff"\)/)
    assert.match(face, /font-display: swap;/)
    // P, m, o–p, r–t: the letters of the word and no other.
    const range = /unicode-range: ([^;]+);/.exec(face)![1]!
    const letters = range.split(',').flatMap((part) => {
      const [from, to = from] = part.trim().replace(/U\+/g, '').split('-').map((hex) => Number.parseInt(hex!, 16))
      return Array.from({ length: to! - from! + 1 }, (_, i) => String.fromCodePoint(from! + i))
    })
    assert.deepEqual(letters.sort().join(''), [...new Set('Prompts')].sort().join(''))
    assert.ok(readFileSync(join(root, 'src/assets/fonts/instrument-serif-italic-prompts.woff')).length < 4_000)
    // Small as it is, the build keeps it a file of its own: the policy allows fonts from 'self' only, not data:.
    assert.match(read('vite.config.ts'), /"font-src 'self'"/)
    assert.match(read('vite.config.ts'), /assetsInlineLimit: \(file: string\) => \(\/\\\.\(woff2\?\|ttf\|otf\)\$\/\.test\(file\) \? false : undefined\)/)
    // Where it is used: the name on the home page and beside the mark.
    const italic = sources('src').filter((path) => /\bitalic text-accent\b/.test(read(path)))
    assert.deepEqual(italic.sort(), ['src/components/brand/Logo.tsx', 'src/components/feed/Hero.tsx'])
  })

  it('is our own file, small, swapped in, with its licence beside it', () => {
    const css = read('src/index.css')
    const face = /@font-face \{\s*font-family: "Instrument Serif";.*?\}/s.exec(css)![0]
    assert.match(face, /url\("\.\/assets\/fonts\/instrument-serif-up\.woff2"\) format\("woff2"\)/)
    assert.match(face, /font-display: swap;/)
    assert.ok(readFileSync(join(root, 'src/assets/fonts/instrument-serif-up.woff2')).length < 20_000)
    assert.match(read('src/assets/fonts/OFL.txt'), /Instrument Serif Project Authors[\s\S]*SIL OPEN FONT LICENSE Version 1\.1/)
    // Nothing comes from anywhere else.
    assert.ok(!/https?:\/\//.test(css.replace(/\/\*.*?\*\//gs, '')))
  })

  it('has stand-ins as wide as it is, for the moment before it is there', () => {
    const css = read('src/index.css')
    const stand = [...css.matchAll(/@font-face \{\s*font-family: "(Instrument Serif Fallback[^"]*)";\s*src: (local[^;]+);\s*size-adjust: ([\d.]+)%;/g)]
    assert.deepEqual(stand.map(([, name]) => name), ['Instrument Serif Fallback', 'Instrument Serif Fallback 2'])
    assert.ok(stand.every(([, , , width]) => Number(width) > 70 && Number(width) < 90))
    assert.match(css, /--font-serif: "Instrument Serif", "Instrument Serif Fallback", "Instrument Serif Fallback 2", Georgia/)
  })
})
