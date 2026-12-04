/**
 * Example images of prompts and skills: on cards and pages, in the share forms, in the review queue and the admin's editor,
 * and what the two clients do with them.
 */
import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import { type ComponentType, createElement as h } from 'react'
import type { Api, CurationItem, DraftImage, ImageRole, Prompt, PromptDraft, PromptImage, QueueItem, Skill, SkillDetail, SkillDraft, SkillSubmission, Submission } from '../src/lib/api/types.ts'
import { coverOf, imageLabel, moreThanOnCard, moved, stepped } from '../src/lib/images.ts'
import { buttonsIn, cardsIn, type Data, linksIn, mainOf, openApp, signedInAs, textOf } from './support/app.ts'
import { prompt } from './support/prompts.ts'
import { curationItem, skill } from './support/skills.ts'
import { stored } from './support/vite.ts'

let app: Awaited<ReturnType<typeof openApp>>
before(async () => {
  app = await openApp()
})
after(async () => {
  await app.close()
})

const image = (n: number, extra: Partial<PromptImage> = {}): PromptImage => ({
  id: `I${String(n).padStart(9, '0')}`,
  url: `/img/x/${n}.webp`,
  thumbUrl: `/img/x/${n}-t.webp`,
  width: 1200,
  height: 800,
  role: 'result',
  alt: '',
  ...extra,
})
const images = (count: number, extra: Partial<PromptImage> = {}) => Array.from({ length: count }, (_, i) => image(i + 1, extra))
const withImages = (count: number, extra: Partial<Prompt> = {}): Prompt => ({ ...prompt(), images: images(count), ...extra })

/** Every picture: where it's from, what it's called, whether it waits until it's near the window. */
const picturesIn = (html: string) =>
  [...html.matchAll(/<img\b([^>]*)>/g)].map(([, attributes = '']) => {
    const read = (name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(attributes)?.[1] ?? ''
    return { src: read('src'), alt: read('alt'), lazy: read('loading') === 'lazy' }
  })
const srcs = (html: string) => picturesIn(html).map(({ src }) => src)

/* ---------------------------------------------------------------- what there is to say about them */

describe('images', () => {
  it('a cover is the first thing it made, or else the first image', () => {
    const [a, b] = [image(1, { role: 'input' }), image(2)]
    assert.equal(coverOf([a, b]), b)
    assert.equal(coverOf([a]), a)
    assert.equal(coverOf([]), undefined)
    assert.equal(coverOf(undefined), undefined)
  })

  it('a card says how many more there are than it shows', () => {
    const of = (...roles: ImageRole[]) => moreThanOnCard({ images: roles.map((role, i) => image(i, { role })), body: 'x' })
    assert.deepEqual([of(), of('result'), of('result', 'result'), of('result', 'result', 'result', 'result')], [0, 0, 1, 3])
    // Before and after are on it together.
    assert.deepEqual([of('input', 'result'), of('input', 'result', 'result', 'result'), of('input', 'input')], [0, 2, 1])
  })

  it('has a name of its own, whatever its maker wrote', () => {
    assert.equal(imageLabel(image(1, { alt: ' A coast ' }), 0, 3, 'Title'), 'A coast')
    assert.equal(imageLabel(image(1), 0, 1, 'Title'), 'Example result: Title')
    assert.equal(imageLabel(image(1), 1, 3, 'Title'), 'Example result, image 2 of 3: Title')
    assert.equal(imageLabel(image(1, { role: 'input' }), 0, 2, 'Title'), 'Starting image, image 1 of 2: Title')
  })

  it('are put in order, and looked through around and around', () => {
    assert.deepEqual(moved(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b'])
    assert.deepEqual(moved(['a', 'b', 'c'], 0, 1), ['b', 'a', 'c'])
    for (const [from, to] of [
      [0, -1],
      [2, 3],
      [5, 0],
    ] as const) {
      assert.deepEqual(moved(['a', 'b', 'c'], from, to), ['a', 'b', 'c'])
    }
    assert.deepEqual([stepped(0, 1, 3), stepped(2, 1, 3), stepped(0, -1, 3), stepped(0, 1, 1), stepped(0, 1, 0)], [1, 0, 2, 0, 0])
  })
})

/* ---------------------------------------------------------------- cards */

describe('a prompt card', () => {
  type Props = { prompt: Prompt; rank?: number; inert?: boolean }
  const card = async (props: Props) => {
    const { PromptCard } = await app.load<{ PromptCard: ComponentType<Props> }>('/src/components/prompt/PromptCard.tsx')
    return app.render(h(PromptCard, props))
  }

  it('shows the first image, card-size, and how many more there are', async () => {
    for (const [count, badge] of [
      [1, null],
      [2, '+1 more image'],
      [4, '+3 more images'],
    ] as const) {
      const html = await card({ prompt: withImages(count) })
      assert.deepEqual(picturesIn(html), [{ src: '/img/x/1-t.webp', alt: '', lazy: true }])
      if (badge) assert.ok(textOf(html).includes(badge), textOf(html))
      else assert.doesNotMatch(textOf(html), /more image/)
    }
  })

  it('a picked one has its badge as well; before and after are both there', async () => {
    const picked = textOf(await card({ prompt: withImages(3, { adminChoice: true }), rank: 2 }))
    assert.match(picked, /#2 Admin choice \+2 more images/)
    const compared = withImages(0, { images: [image(1, { role: 'input' }), image(2), image(3)] })
    const html = await card({ prompt: compared })
    assert.deepEqual(srcs(html), ['/img/x/2-t.webp', '/img/x/1-t.webp'])
    assert.ok(picturesIn(html).every(({ lazy }) => lazy))
    assert.match(textOf(html), /\+1 more image/)
  })

  it('without images has none, and no badge, whatever it shows instead', async () => {
    for (const extra of [{}, { sampleOutput: '- [x] One\n- [x] Two' }, { sampleOutput: '# Heading\nText' }, { adminChoice: true }]) {
      const html = await card({ prompt: { ...prompt(), ...extra } })
      assert.deepEqual(picturesIn(html), [])
      assert.doesNotMatch(textOf(html), /more image/)
    }
  })
})

describe('a skill card', () => {
  type Props = { skill: Skill; inert?: boolean; short?: boolean }
  const card = async (props: Props) => {
    const { SkillCard } = await app.load<{ SkillCard: ComponentType<Props> }>('/src/components/skill/SkillCard.tsx')
    return app.render(h(SkillCard, props))
  }

  it('has its cover on top, card-size, and how many more there are', async () => {
    const one = await card({ skill: skill({ images: images(1) }) })
    assert.deepEqual(picturesIn(one), [{ src: '/img/x/1-t.webp', alt: '', lazy: true }])
    assert.doesNotMatch(textOf(one), /more image/)
    const four = await card({ skill: skill({ images: images(4) }) })
    assert.equal(picturesIn(four).length, 1)
    assert.match(textOf(four), /^\+3 more images Coding Admin choice/)
  })

  it('without images is the same as before there were any: no picture, no box for one, the same classes', async () => {
    const bare = skill({ images: undefined })
    const html = await card({ skill: bare })
    assert.deepEqual(picturesIn(html), [])
    assert.doesNotMatch(html, /aspect-\[16\/9\]|self-start|more image/)
    // An empty list is none.
    assert.equal(await card({ skill: { ...bare, images: [] } }), html)
    // Its first child is the text.
    assert.match(html, /^<article [^>]*><div class="flex flex-1 flex-col px-2 pt-3">/)
  })

  it('in a preview leads nowhere and counts nothing', async () => {
    const html = await card({ skill: skill({ images: images(2), credit: undefined }), inert: true })
    assert.deepEqual(linksIn(html), [])
    assert.match(html, /<button[^>]*disabled/)
    assert.deepEqual(buttonsIn(html).map(({ text }) => text), ['Copy install'])
    assert.doesNotMatch(textOf(html), /Impressions|People used/)
    assert.deepEqual(linksIn(await card({ skill: skill({ command: undefined, credit: undefined }), inert: true })), [])
  })

  it('beside cards with pictures keeps its own height; in a grid without any, nothing changes', async () => {
    const { SkillGrid } = await app.load<{ SkillGrid: ComponentType<{ skills: Skill[] }> }>('/src/components/skill/SkillCard.tsx')
    const grid = (skills: Skill[]) => cardsIn(app.render(h(SkillGrid, { skills }))).map(({ html }) => html.includes('self-start'))
    const [plain, pictured] = [skill({ images: undefined }), skill({ images: images(1) })]
    assert.deepEqual(grid([plain, plain]), [false, false])
    assert.deepEqual(grid([pictured, pictured]), [false, false])
    assert.deepEqual(grid([plain, pictured]), [true, false])
  })
})

/* ---------------------------------------------------------------- pages */

describe('on its page', () => {
  const openPrompt = (item: Prompt, data: Data = []) => app.open(`/p/${item.slug}-${item.id}`, [[['prompt', item.id], item], [['related', item.id], []], ...data])
  const openSkill = (item: SkillDetail, data: Data = []) => app.open(`/skills/${item.slug}-${item.id}`, [[['skill', item.id], item], [['skills'], [item]], ...data])
  const pages = {
    prompt: (count: number, extra: Partial<PromptImage> = {}) => openPrompt(withImages(0, { title: 'Title', images: images(count, extra) })),
    skill: (count: number, extra: Partial<PromptImage> = {}) => openSkill(skill({ name: 'Title', images: count ? images(count, extra) : undefined })),
  }
  const gallery = (html: string) => /<section[^>]*aria-label="Example result".*?<\/section>/s.exec(mainOf(html))?.[0] ?? ''

  for (const kind of ['prompt', 'skill'] as const) {
    it(`a ${kind}'s images: one large, all of them under it, each with a name`, async () => {
      const html = gallery(await pages[kind](4))
      const [backdrop, shown, ...thumbs] = picturesIn(html)
      assert.deepEqual([backdrop!.src, backdrop!.alt], ['/img/x/1-t.webp', ''])
      assert.deepEqual(shown, { src: '/img/x/1.webp', alt: 'Example result, image 1 of 4: Title', lazy: false })
      assert.deepEqual(thumbs.map(({ src, lazy }) => [src, lazy]), [1, 2, 3, 4].map((n) => [`/img/x/${n}-t.webp`, true]))
      assert.deepEqual(
        buttonsIn(html).map(({ text, on }) => [text, on]),
        [['Enlarge: Example result, image 1 of 4: Title', ''], ['Show image 1', 'true'], ['Show image 2', 'false'], ['Show image 3', 'false'], ['Show image 4', 'false']],
      )
      // Closed until somebody asks: its dialog has nothing in it.
      assert.match(html, /<dialog aria-label="Images: Title"[^>]*><\/dialog>/)
    })

    it(`a ${kind} with one has no row under it, and its description is its name`, async () => {
      const html = gallery(await pages[kind](1, { alt: 'A coast from above' }))
      assert.deepEqual(srcs(html), ['/img/x/1-t.webp', '/img/x/1.webp'])
      assert.equal(picturesIn(html)[1]!.alt, 'A coast from above')
      assert.deepEqual(buttonsIn(html).map(({ text }) => text), ['Enlarge: A coast from above'])
    })

    it(`a ${kind} without images has no gallery, no dialog and no empty box`, async () => {
      const html = mainOf(await pages[kind](0))
      assert.equal(gallery(html), '')
      assert.doesNotMatch(html, /<dialog aria-label="Images|aria-label="Enlarge|more image/)
      // (The faces on its provenance tag aren't its pictures.)
      assert.deepEqual(picturesIn(html).filter(({ src }) => !src.startsWith('https://github.com/')), [])
    })
  }

  it('before and after, and the others beside it', async () => {
    const item = withImages(0, { images: [image(1, { role: 'input', alt: 'Before' }), image(2, { alt: 'After' }), image(3)] })
    const html = gallery(await openPrompt(item))
    assert.deepEqual(buttonsIn(html).map(({ text }) => text), ['Enlarge the images', 'Show before and after', 'Show image 2'])
    assert.match(html, /role="slider"/)
    const alone = gallery(await openPrompt(withImages(0, { images: item.images.slice(0, 2) })))
    assert.deepEqual(buttonsIn(alone).map(({ text }) => text), ['Enlarge the images'])
  })

  it('the admin, and nobody else, has a way to change them: in the page\'s "⋯" menu, with how many there are', async () => {
    type Groups = (props: object, open: () => void, choice: { toggle: () => void; pending: boolean }) => Array<{ items: Array<{ label: string }> }>
    const { itemMenuGroups } = await app.load<{ itemMenuGroups: Groups }>('/src/components/item/ItemMenu.tsx')
    const offered = (isAdmin: boolean, mine: boolean, imageCount: number) =>
      itemMenuGroups({ item: { kind: 'prompt', id: 'P000000001', title: 'X' }, mine, isAdmin, adminChoice: false, credit: null, imageCount }, () => undefined, {
        toggle: () => undefined,
        pending: false,
      })
        .flatMap((group) => group.items.map((item) => item.label))
        .filter((label) => /images/i.test(label))
    assert.deepEqual(offered(true, false, 2), ['Images (2)'])
    assert.deepEqual(offered(true, true, 0), ['Add images'])
    assert.deepEqual(offered(false, true, 2), [])
    assert.deepEqual(offered(false, false, 4), [])
    // On the page itself there is no such button, for anybody.
    const buttons = (html: string) => buttonsIn(mainOf(html)).flatMap(({ text }) => (/images/i.test(text) && !/Enlarge/.test(text) ? [text] : []))
    assert.deepEqual(await signedInAs('admin', async (me) => buttons(await openPrompt(withImages(2), me))), [])
    assert.deepEqual(await signedInAs('admin', async (me) => buttons(await openSkill(skill({ images: images(4) }), me))), [])
  })
})

describe('the lightbox', () => {
  type Props = { images: PromptImage[]; title: string; index: number | null; onIndex: () => void }
  const open = async (index: number | null, list = images(3)) => {
    const { Lightbox } = await app.load<{ Lightbox: ComponentType<Props> }>('/src/components/images/Lightbox.tsx')
    return app.render(h(Lightbox, { images: list, title: 'Title', index, onIndex: () => undefined }))
  }

  it('shows one whole image with its name, which of how many, and the way to the others', async () => {
    const html = await open(1)
    assert.deepEqual(picturesIn(html).map(({ src, alt }) => [src, alt]), [['/img/x/2.webp', 'Example result, image 2 of 3: Title']])
    assert.match(textOf(html), /2 \/ 3/)
    assert.match(html, /aria-live="polite"/)
    assert.deepEqual(buttonsIn(html).map(({ text }) => text), ['Close', 'Previous image', 'Next image'])
  })

  it('one alone leads nowhere else; its description is under it', async () => {
    const html = await open(0, [image(1, { alt: 'A coast', role: 'input' })])
    assert.deepEqual(buttonsIn(html).map(({ text }) => text), ['Close'])
    assert.match(textOf(html), /Starting image · A coast/)
  })

  it('closed is empty', async () => {
    assert.deepEqual(picturesIn(await open(null)), [])
  })
})

/* ---------------------------------------------------------------- the share forms */

describe('the share forms', () => {
  type Check = { safeParse: (input: unknown) => { success: boolean; error?: { issues: Array<{ path: unknown[]; message: string }> } } }
  const draftImages = (count: number): DraftImage[] => images(count).map((one, i) => ({ ...one, id: `new-${i}`, bytes: 1000 }))
  const drafts = {
    prompt: { title: 'A good title', body: 'A prompt that is long enough.', type: 'image', whatItDoes: 'Makes a picture of it.', tools: ['Flux'], tags: [], videoUrl: '', sampleOutput: '', tips: '', settings: '' },
    skill: { name: 'a-skill', body: '---\nname: a-skill\n---\n\nDo it.', type: 'coding', whatItDoes: 'Does the thing for you.', command: '', requirements: '' },
  }

  for (const kind of ['prompt', 'skill'] as const) {
    it(`a ${kind} may have none to four images, and not a fifth`, async () => {
      const schemas = await app.load<Record<string, Check>>('/src/lib/validation.ts')
      const check = (count: number) => schemas[`${kind}DraftSchema`]!.safeParse({ ...drafts[kind], images: draftImages(count) })
      assert.deepEqual([0, 1, 2, 3, 4].map((count) => check(count).success), [true, true, true, true, true])
      const five = check(5)
      assert.deepEqual([five.success, five.error?.issues.map(({ path, message }) => [path[0], message])], [false, [['images', 'Up to 4 images']]])
    })
  }

  it("what the form lets through is what the server's own check takes", async () => {
    const schemas = await app.load<Record<string, Check>>('/src/contract/schemas.ts')
    const upload = (n: number) => ({ uploadId: `U${String(n).padStart(15, '0')}`, role: 'result', alt: '' })
    for (const kind of ['prompt', 'skill'] as const) {
      const check = (count: number) => schemas[`${kind}Request`]!.safeParse({ ...drafts[kind], images: Array.from({ length: count }, (_, i) => upload(i)) }).success
      assert.deepEqual([check(0), check(1), check(4), check(5)], [true, true, true, false])
    }
  })

  type UploaderProps = { value: DraftImage[]; onChange: () => void; roles?: boolean }
  const uploader = async (count: number, roles = false) => {
    const { ImageUploader } = await app.load<{ ImageUploader: ComponentType<UploaderProps> }>('/src/components/share/ImageUploader.tsx')
    return app.render(h(ImageUploader, { value: draftImages(count), onChange: () => undefined, roles }))
  }

  it('offer room for another as long as there is some', async () => {
    const adds = async (count: number) => buttonsIn(await uploader(count)).flatMap(({ text }) => (/^Add/.test(text) ? [text] : []))
    assert.deepEqual(await adds(0), ['Add image JPG, PNG or WebP'])
    assert.deepEqual(await adds(3), ['Add another JPG, PNG or WebP'])
    assert.deepEqual(await adds(4), [])
  })

  it('let each be described, moved, replaced and removed; the first is the cover', async () => {
    const html = await uploader(3, true)
    const buttons = [...html.matchAll(/<button\b([^>]*)>/g)].map(([, attributes = '']) => ({
      name: /aria-label="([^"]*)"/.exec(attributes)?.[1],
      disabled: / disabled=""/.test(attributes),
    }))
    const named = (name: string) => buttons.find((button) => button.name === name)
    for (const n of [1, 2, 3]) for (const what of ['Remove', 'Replace']) assert.ok(named(`${what} image ${n}`), `${what} ${n}`)
    assert.deepEqual([1, 2, 3].map((n) => named(`Move image ${n} forward`)!.disabled), [true, false, false])
    assert.deepEqual([1, 2, 3].map((n) => named(`Move image ${n} back`)!.disabled), [false, false, true])
    assert.equal(textOf(html).split('Cover').length - 1, 1)
    assert.equal([...html.matchAll(/aria-label="Describe image \d, for people who can&#x27;t see it"/g)].length, 3)
    assert.equal([...html.matchAll(/role="radiogroup"/g)].length, 3)
    // A skill has no starting images.
    assert.doesNotMatch(await uploader(3), /role="radiogroup"/)
  })

  it('a prompt and a skill each have their own, one click apart', async () => {
    const me: Data = [[['me', 'u1'], { profile: { handle: 'ann', displayName: 'Ann', bio: '', links: [], joinedAt: '2026-11-01T00:00:00.000Z' }, isAdmin: false }]]
    const at = (address: string) => signedInAs('creator', async () => mainOf(await app.open(address, me)))
    const prompts = await at('/share')
    assert.match(prompts, /<h1[^>]*>Share a prompt<\/h1>/)
    const tabs = (html: string) => linksIn(html).filter(({ href }) => href.startsWith('/share')).map(({ href, text }) => [href, text])
    assert.deepEqual(tabs(prompts), [['/share', 'Prompt'], ['/share/skill', 'Skill']])
    assert.match(textOf(prompts), /Example images optional 0\/4/)
    const skills = await at('/share/skill')
    assert.match(skills, /<h1[^>]*>Share a skill<\/h1>/)
    assert.match(textOf(skills), /Name .*SKILL\.md .*Type .*In one sentence, what does it do\? .*Install command .*What it needs .*Example images optional 0\/4/)
    assert.equal(app.routeOf('/share/skill')?.path, 'share/skill')
    assert.equal(app.routeOf('/share/k7Qp2xRm4T')?.path, 'share/:id')
    // Signed out, both ask for a sign-in first.
    assert.match(textOf(mainOf(await app.open('/share/skill'))), /Share a skill .*Your skill is reviewed before it goes live/)
  })
})

/* ---------------------------------------------------------------- the admin */

describe('the review queue', () => {
  const times = { status: 'pending' as const, createdAt: '2026-11-30T00:00:00.000Z', updatedAt: '2026-11-30T00:00:00.000Z' }
  const queue: QueueItem[] = [
    { kind: 'prompt', submission: { ...withImages(0, { title: 'A prompt', images: images(4, { alt: 'Seen' }) }), ...times } satisfies Submission, similar: [] },
    { kind: 'skill', submission: { ...skill({ name: 'a-skill', images: images(2), credit: undefined, adminChoice: undefined }), ...times } satisfies SkillSubmission },
    { kind: 'skill', submission: { ...skill({ name: 'bare-skill', images: undefined }), ...times } },
  ]
  const open = () => signedInAs('admin', async (me) => mainOf(await app.open('/admin', [...me, [['admin-queue'], queue], [['admin-reports'], []]])))

  it('has prompts and skills, each with every image it came with', async () => {
    const html = await open()
    assert.match(textOf(html), /Waiting for review 3/)
    const entries = html.split('<li class="rounded-2xl').slice(1)
    assert.deepEqual(entries.map((entry) => cardsIn(entry)[0]!.title), ['A prompt', 'a-skill', 'bare-skill'])
    const enlarge = entries.map((entry) => buttonsIn(entry).filter(({ text }) => text.startsWith('Enlarge')).length)
    assert.deepEqual(enlarge, [4, 2, 0])
    assert.match(textOf(entries[0]!), /4 images Seen Seen Seen Seen/)
    assert.match(textOf(entries[1]!), /2 images No description No description/)
    assert.doesNotMatch(textOf(entries[2]!), /images/)
    for (const entry of entries) assert.deepEqual(buttonsIn(entry).flatMap(({ text }) => (/^(Approve|Reject)$/.test(text) ? [text] : [])), ['Approve', 'Reject'])
  })

  it('has all of a skill to read: its text, how it is installed, and a word of warning', async () => {
    const entry = (await open()).split('<li class="rounded-2xl')[2]!
    const text = textOf(entry)
    assert.match(text, /--- name: a-skill --- # a-skill Read \{\{this\}\} <first>\./)
    assert.match(text, /With the skills CLI npx skills add ann\/a-skill/)
    assert.match(text, /Read all of it before you approve it/)
  })
})

describe("the admin's list", () => {
  it('shows the cover of what has images, and how many', async () => {
    const { ChoicePanel } = await app.load<{ ChoicePanel: ComponentType }>('/src/components/admin/ChoicePanel.tsx')
    const items: CurationItem[] = [
      { ...curationItem(withImages(3)), images: images(3) },
      { ...curationItem(skill()), images: [] },
      // (From a backend from before this: no images named at all.)
      curationItem(prompt()),
    ]
    const html = app.render(h(ChoicePanel), [[['admin-choice', ''], items]])
    const rows = [...html.matchAll(/<li\b.*?<\/li>/gs)].map(([row]) => row)
    assert.deepEqual(rows.map((row) => srcs(row)), [['/img/x/1-t.webp'], [], []])
    assert.deepEqual(rows.map((row) => buttonsIn(row).find(({ text }) => /images/i.test(text))?.text), ['Images (3)', 'Add images', 'Add images'])
    assert.ok(buttonsIn(html).some(({ text, on }) => text === 'Without images' && on === 'false'))
  })

  it('the editor starts from what the server has, and saves nothing that isn’t changed', async () => {
    const { default: ImagesEditor } = await app.load<{ default: ComponentType<{ item: object; onDone: () => void }> }>('/src/components/admin/ImagesEditor.tsx')
    const render = (kind: 'prompt' | 'skill', list: PromptImage[]) =>
      app.render(h(ImagesEditor, { item: { kind, id: 'x', title: 'Title' }, onDone: () => undefined }), [[['admin-images', kind, 'x'], list]])
    const html = render('prompt', images(2, { alt: 'Seen' }))
    assert.deepEqual(srcs(html), ['/img/x/1-t.webp', '/img/x/2-t.webp'])
    assert.equal([...html.matchAll(/value="Seen"/g)].length, 2)
    assert.match(html, /<button[^>]*disabled=""[^>]*>Save images<\/button>/)
    assert.ok(buttonsIn(html).some(({ text }) => text === 'Remove all'))
    assert.match(html, /role="radiogroup"/)
    assert.doesNotMatch(render('skill', images(2)), /role="radiogroup"/)
    assert.ok(!buttonsIn(render('skill', [])).some(({ text }) => text === 'Remove all'))
  })
})

/* ---------------------------------------------------------------- the clients */

describe('the live client', () => {
  interface Asked {
    method: string
    url: string
    body: unknown
  }
  const asked: Asked[] = []
  let live: Api
  let refuse: (url: string, body: unknown) => object | null
  let slots = 0

  before(async () => {
    live = (await app.load<{ liveApi: Api }>('/src/lib/api/live/index.ts')).liveApi
    const http = await app.load<{ setTokenSource: (source: () => Promise<string>) => void }>('/src/lib/api/live/http.ts')
    http.setTokenSource(async () => 'a-token')
  })
  beforeEach(() => {
    asked.length = 0
    slots = 0
    refuse = () => null
    globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
      const { method = 'GET', body } = init
      const sent = body instanceof FormData ? Object.fromEntries([...body].map(([key, value]) => [key, value instanceof Blob ? value.size : value])) : body ? JSON.parse(String(body)) : undefined
      asked.push({ method, url, body: sent })
      const refused = refuse(url, sent)
      if (refused) return new Response(JSON.stringify({ error: refused }), { status: 400 })
      if (url.endsWith('/uploads')) {
        slots += 1
        const form = (size: string) => ({ url: `https://bucket/${size}`, fields: { key: `${size}-${slots}` }, maxBytes: 1, maxSide: 1 })
        return new Response(JSON.stringify({ uploadId: `upload-${slots}`, full: form('full'), thumb: form('thumb') }))
      }
      if (url.startsWith('https://bucket/')) return new Response(null, { status: 204 })
      if (url.endsWith('/images')) return new Response(JSON.stringify({ images: [] }))
      if (url === '/api/admin/queue') return new Response(JSON.stringify({ items: [] }))
      return new Response(JSON.stringify({ images: [], publishedAt: null, updatedAt: '2026-11-30T00:00:00.000Z' }))
    }) as typeof fetch
  })

  const fresh = (): DraftImage => ({
    ...image(0),
    id: 'new',
    bytes: 3,
    files: { full: new Blob(['abc'], { type: 'image/webp' }), thumb: new Blob(['a'], { type: 'image/webp' }), contentType: 'image/webp' },
  })
  const kept = (id: string): DraftImage => ({ ...image(0), id: 'existing', serverId: id, bytes: 0, alt: 'Kept' })
  const skillDraft = (list: DraftImage[]): SkillDraft => ({ name: 'a-skill', type: 'coding', whatItDoes: 'Does it.', body: 'Text', command: 'x', requirements: '', images: list })
  const promptDraft = (list: DraftImage[]) => ({ title: 'T', body: 'B', type: 'image', whatItDoes: 'W', tools: [], tags: [], images: list, videoUrl: '', sampleOutput: '', tips: '', settings: '' }) as PromptDraft
  const sent = (url: string) => asked.filter((one) => one.url === url).map(({ method, body }) => [method, body])

  it('uploads each image through its own form, then sends all of them in their order', async () => {
    await live.submitSkill(skillDraft([fresh(), kept('I1'), { ...fresh(), alt: 'New' }]))
    assert.deepEqual(asked.filter(({ url }) => url.startsWith('https://bucket')).length, 4)
    const [[method, body]] = sent('/api/skills') as [[string, { images: unknown[] }]]
    assert.equal(method, 'POST')
    const uploads = body.images as Array<{ uploadId?: string; imageId?: string; role: string; alt: string }>
    assert.deepEqual(uploads.map(({ imageId, role, alt }) => [imageId, role, alt]), [[undefined, 'result', ''], ['I1', 'result', 'Kept'], [undefined, 'result', 'New']])
    assert.deepEqual(new Set(uploads.flatMap(({ uploadId }) => uploadId ?? [])), new Set(['upload-1', 'upload-2']))
    await live.submitPrompt(promptDraft([]))
    assert.deepEqual((sent('/api/prompts')[0]![1] as { images: unknown[] }).images, [])
  })

  it('doesn’t send an image again when the form is sent again, unless it was the image that was wrong', async () => {
    const draft = promptDraft([fresh(), fresh()])
    refuse = (url) => (url === '/api/prompts' ? { code: 'conflict', message: 'x', fields: { body: 'Already there' } } : null)
    await assert.rejects(live.submitPrompt(draft))
    assert.equal(slots, 2)
    refuse = () => null
    await live.submitPrompt(draft)
    assert.equal(slots, 2)

    const bad = promptDraft([fresh()])
    refuse = (url) => (url === '/api/prompts' ? { code: 'validation', message: 'x', fields: { images: 'Not a picture' } } : null)
    await assert.rejects(live.submitPrompt(bad))
    refuse = () => null
    await live.submitPrompt(bad)
    assert.equal(slots, 4)

    // One that didn't upload is tried again.
    const unlucky = promptDraft([fresh()])
    refuse = (url) => (url.startsWith('https://bucket') ? { code: 'x', message: 'x' } : null)
    await assert.rejects(live.submitPrompt(unlucky), /didn't upload/)
    refuse = () => null
    await live.submitPrompt(unlucky)
    assert.equal(slots, 6)
  })

  it('changes the images of something published with forms of the admin’s own, and says what it started from', async () => {
    await live.setItemImages({ kind: 'skill', id: 'S1' }, [kept('I2'), fresh()], ['I1', 'I2'])
    assert.deepEqual(asked.filter(({ url }) => url.endsWith('/uploads')).map(({ url }) => url), ['/api/admin/uploads'])
    assert.deepEqual(sent('/api/admin/skills/S1/images'), [
      ['PUT', { images: [{ imageId: 'I2', role: 'result', alt: 'Kept' }, { uploadId: 'upload-1', role: 'result', alt: '' }], before: ['I1', 'I2'] }],
    ])
    await live.getItemImages({ kind: 'prompt', id: 'P1' })
    assert.deepEqual(sent('/api/admin/prompts/P1/images'), [['GET', undefined]])
  })

  it('reviews prompts and skills; a backend from before skills could be shared has none waiting', async () => {
    assert.deepEqual(await live.getQueue(), [])
    await live.approve({ kind: 'skill', id: 'S1' })
    await live.approve({ kind: 'prompt', id: 'P1' })
    await live.reject({ kind: 'skill', id: 'S1' }, 'Why')
    assert.deepEqual(sent('/api/admin/skills/S1/approve'), [['POST', undefined]])
    assert.deepEqual(sent('/api/admin/prompts/P1/approve'), [['POST', undefined]])
    assert.deepEqual(sent('/api/admin/skills/S1/reject'), [['POST', { reason: 'Why' }]])
  })
})

describe('the demo', () => {
  const draftOf = (count: number): SkillDraft => ({
    name: 'demo-skill',
    type: 'fun',
    whatItDoes: 'Does a demo of it.',
    body: `Text ${count} of a skill that is long enough.`,
    command: '',
    requirements: '',
    images: images(count).map((one) => ({ ...one, bytes: 1, id: one.id! })),
  })

  it('takes a skill with images, reviews it, shows it, and lets its admin change the images', async () => {
    const demo = (await app.load<{ mockApi: Api }>('/src/lib/api/mock/server.ts')).mockApi
    stored.clear()
    stored.set('up:demo-session', JSON.stringify({ userId: 'u1', email: 'a@example.com', name: 'A', isAdmin: true }))
    await demo.createProfile({ handle: 'ann', displayName: 'Ann', bio: '', links: [] })
    const shared = await demo.submitSkill(draftOf(2))
    assert.deepEqual([shared.status, shared.images?.length], ['pending', 2])
    await assert.rejects(demo.getSkill(shared.id))
    const waiting = await demo.getQueue()
    assert.deepEqual(waiting.map(({ kind, submission }) => [kind, submission.id, submission.images?.length]), [['skill', shared.id, 2]])
    await demo.approve({ kind: 'skill', id: shared.id })
    assert.equal((await demo.getSkill(shared.id)).images?.length, 2)
    assert.ok((await demo.getCreator('ann')).skills.some(({ id }) => id === shared.id))

    const item = { kind: 'skill', id: shared.id } as const
    const now = await demo.getItemImages(item)
    const ids = now.map(({ id }) => id!)
    const [a, b] = now.map((one) => ({ ...one, id: one.id!, bytes: 0, serverId: one.id }))
    await demo.setItemImages(item, [b!, a!], ids)
    assert.deepEqual((await demo.getSkill(shared.id)).images?.map(({ id }) => id), [ids[1], ids[0]])
    await assert.rejects(demo.setItemImages(item, [], ids), /changed in the meantime/)
    await assert.rejects(demo.setItemImages(item, [a!, a!, a!, a!, a!], [ids[1]!, ids[0]!]), /Up to 4/)
    await demo.setItemImages(item, [], [ids[1]!, ids[0]!])
    assert.equal((await demo.getSkill(shared.id)).images, undefined)

    // A seeded prompt's images have no IDs: the editor can tell them apart all the same.
    const seeded = (await demo.getFeed({ sort: 'new', type: 'image', page: 1 })).items.find((one) => one.images.length)!
    const its = await demo.getItemImages({ kind: 'prompt', id: seeded.id })
    assert.ok(its.every(({ id }) => id) && new Set(its.map(({ id }) => id)).size === its.length)
    stored.clear()
  })
})
