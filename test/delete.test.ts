/** Deleting a prompt or a skill: who is offered it, the question before it, what happens then, and what it leaves behind here. */
import './support/dom.ts'
import assert from 'node:assert/strict'
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import { act, createElement as h, type ComponentType } from 'react'
import type { Api, ApiError, ItemKind, ItemRef, Prompt, SkillDetail, SkillSubmission, Submission } from '../src/lib/api/types.ts'
import type { Data } from './support/app.ts'
import { prompt } from './support/prompts.ts'
import { all, button, buttons, click, nameOf, openScreen, press, until } from './support/screen.ts'
import { credit, curationItem, skill } from './support/skills.ts'
import { openVite, stored } from './support/vite.ts'

let app: Awaited<ReturnType<typeof openScreen>>
/** What the pages call. Its `deleteItem` is replaced below; the rest is the demo's own. */
let api: Api
let asked: ItemRef[] = []
/** The app's own (a class is only itself where it was loaded). */
let Refusal: typeof ApiError
/** What the server answers. */
let answer: () => Promise<void> = async () => undefined

before(async () => {
  app = await openScreen()
  api = (await app.load<{ mockApi: Api }>('/src/lib/api/mock/server.ts')).mockApi
  Refusal = (await app.load<{ ApiError: typeof ApiError }>('/src/lib/api/types.ts')).ApiError
  api.deleteItem = async (item) => {
    asked.push(item)
    await answer()
  }
})
after(async () => {
  await app.close()
})
beforeEach(() => {
  asked = []
  answer = async () => undefined
})
afterEach(async () => {
  await app.leave()
  // (Not `stored.clear()`: the stores were read when the app was loaded.)
  for (const key of ['up:demo-session', 'up:mock:deleted']) stored.delete(key)
})

/* ---------------------------------------------------------------- who, and what */

type Who = 'nobody' | 'owner' | 'stranger' | 'admin' | 'owner and admin'
const PROFILE = { handle: 'tester', displayName: 'Tester', bio: '', links: [], joinedAt: '2026-10-01T00:00:00.000Z' }

/** Signed in as. `tester` posted everything below. */
function as(who: Who): Data {
  if (who === 'nobody') return []
  stored.set('up:demo-session', JSON.stringify({ userId: 'u1', email: 'someone@example.com', name: 'Someone', isAdmin: false }))
  const profile = { ...PROFILE, handle: who.startsWith('owner') ? 'tester' : 'somebody.else' }
  return [[['me', 'u1'], { profile, isAdmin: who.includes('admin') }]]
}

const author = { handle: 'tester', displayName: 'Tester' }
const totals = { prompts: 1, likes: 0, copies: 0, impressions: 0, used: 0 }
const creatorPage = (prompts: Prompt[], skills: SkillDetail[] = []) => ({ profile: PROFILE, prompts, skills, totals, makes: [], badges: [] })
const feed = (items: Prompt[]) => ({ pages: [{ items, nextPage: null, total: items.length, generatedAt: '2026-11-29T00:00:00.000Z' }], pageParams: [1] })

function dataOf(kind: ItemKind, item: Prompt | SkillDetail): Data {
  if (kind === 'prompt') return [[['prompt', item.id], item], [['related', item.id], []], [['creator', 'tester'], creatorPage([item as Prompt])]]
  return [[['skill', item.id], item], [['skills'], [item]]]
}
const newItem = (kind: ItemKind): Prompt | SkillDetail => (kind === 'prompt' ? prompt() : skill({ author, credit: undefined, adminChoice: undefined }))
const pathOf = (kind: ItemKind, item: Prompt | SkillDetail) => `${kind === 'prompt' ? '/p' : '/skills'}/${item.slug}-${item.id}`
const titleOf = (item: Prompt | SkillDetail) => ('title' in item ? item.title : item.name)
const openPage = (kind: ItemKind, item: Prompt | SkillDetail, who: Who, data: Data = []) =>
  app.open(pathOf(kind, item), [...dataOf(kind, item), ...as(who), ...data])

const DELETE = /^Delete “/
/** On an item's page, what only some people do is behind "⋯": open it, if there is one. */
const MORE = 'More actions'
async function openMenu() {
  const more = buttons(MORE)
  if (more.length) await click(more[0]!)
}
/** On an item's page: "⋯", then Delete. */
async function askToDelete() {
  await openMenu()
  await click(button(DELETE))
}
const dialog = () => {
  const open = all('dialog').filter((element) => element.hasAttribute('open'))
  assert.equal(open.length, 1, `${open.length} dialogs are open`)
  return open[0]!
}
/** What the browser tells an open dialog when Esc is pressed. */
const escape = () => act(async () => void dialog().dispatchEvent(new Event('cancel', { cancelable: true })))
const noDialog = () => assert.equal(all('dialog').filter((element) => element.hasAttribute('open')).length, 0)

/* ---------------------------------------------------------------- the button */

for (const kind of ['prompt', 'skill'] as const) {
  describe(`on a ${kind}'s page`, () => {
    it('is there for whoever posted it and for admins, once, and for nobody else', async () => {
      const item = newItem(kind)
      const offered: Record<string, number> = {}
      for (const who of ['nobody', 'stranger', 'owner', 'admin', 'owner and admin'] as const) {
        await openPage(kind, item, who)
        await openMenu()
        offered[who] = buttons(DELETE).length
        await app.leave()
        stored.delete('up:demo-session')
      }
      assert.deepEqual(offered, { nobody: 0, stranger: 0, owner: 1, admin: 1, 'owner and admin': 1 })
    })

    it('counts on what the server says, not on what the browser claims', async () => {
      // The session says "admin"; the server's answer hasn't come, or says otherwise.
      stored.set('up:demo-session', JSON.stringify({ userId: 'u1', email: 'a@example.com', name: 'A', isAdmin: true }))
      const item = newItem(kind)
      await app.open(pathOf(kind, item), [...dataOf(kind, item), [['me', 'u1'], { profile: null, isAdmin: false }]])
      await openMenu()
      assert.equal(buttons(DELETE).length, 0)
    })

    it('of something somebody else made, it is whoever posted it that counts', async () => {
      const item = { ...newItem(kind), credit: credit() }
      await openPage(kind, item, 'owner')
      await openMenu()
      assert.equal(buttons(DELETE).length, 1)
    })
  })
}

describe('on your own profile', () => {
  const now = '2026-12-01T00:00:00.000Z'
  const submission = (status: Submission['status'], title: string): Submission => ({ ...prompt({ title }), status, createdAt: now, updatedAt: now })
  const ownSkill = (status: Submission['status'], name: string): SkillSubmission => ({ ...skill({ name, credit: undefined }), status, createdAt: now, updatedAt: now })

  const open = (prompts: Submission[], skills: SkillSubmission[]) => app.open('/profile', [...as('owner'), [['my-submissions', 'u1'], prompts], [['my-skills', 'u1'], skills]])

  it('is on everything, whatever state it is in', async () => {
    const states = ['pending', 'published', 'rejected', 'removed'] as const
    await open(
      states.map((status) => submission(status, `A ${status} prompt`)),
      states.map((status) => ownSkill(status, `${status}-skill`)),
    )
    assert.deepEqual(
      buttons(DELETE).map(nameOf).sort(),
      [...states.map((status) => `Delete “A ${status} prompt”`), ...states.map((status) => `Delete “${status}-skill”`)].sort(),
    )
    // What was taken down can be deleted, but not edited.
    assert.equal(all('a').filter((link) => /^Edit/.test(nameOf(link)) && nameOf(link) !== 'Edit profile').length, 4)
  })

  it('what is deleted leaves the list at once, and nothing else does; the focus stays on the page', async () => {
    const [one, two] = [submission('pending', 'The first one'), submission('published', 'The second one')]
    const screen = await open([one, two], [ownSkill('published', 'a-skill')])
    await click(button('Delete “The first one”'))
    assert.match(dialog().textContent!, /waiting for review.*This can't be undone/)
    await click(button('Delete prompt', dialog()))
    await until('it is gone', () => buttons('Delete “The first one”').length === 0)
    assert.deepEqual(asked, [{ kind: 'prompt', id: one.id }])
    assert.deepEqual(buttons(DELETE).map(nameOf), ['Delete “The second one”', 'Delete “a-skill”'])
    assert.equal(screen.path(), '/profile')
    noDialog()
    // Not the button that was pressed, which is gone: the list. (Only once the question is gone, too: nothing outside it may
    // have the focus while it is open, in a browser.)
    assert.equal(document.activeElement?.getAttribute('tabindex'), '-1')
    assert.ok(document.activeElement!.contains(all('button').find((b) => nameOf(b) === 'Delete “The second one”')!))
    assert.match(document.body.textContent!, /Prompt deleted.*“The first one” is gone for good/)
  })

  it('the last one leaves an empty profile, not a broken one', async () => {
    const only = submission('published', 'The only one')
    await open([only], [])
    await click(button('Delete “The only one”'))
    await click(button('Delete prompt', dialog()))
    await until('it is empty', () => /You haven't shared anything yet/.test(document.body.textContent!))
  })
})

describe("in the admin's list", () => {
  it('is on prompts and skills, next to taking them down', async () => {
    const { ChoicePanel } = await app.load<{ ChoicePanel: ComponentType }>('/src/components/admin/ChoicePanel.tsx')
    const items = [prompt({ title: 'A prompt' }), skill({ name: 'a-skill' })].map(curationItem)
    const data: Data = [[['admin-choice', ''], items], ...as('admin')]
    await app.show(h(ChoicePanel), data)
    const rows = all('li').map((row) => all('button', row).map(nameOf).slice(-2))
    assert.deepEqual(rows, [
      ['Take down', 'Delete “A prompt”'],
      ['Take down', 'Delete “a-skill”'],
    ])
    await click(button('Delete “a-skill”'))
    await click(button('Delete skill', dialog()))
    await until('it is gone', () => all('li').length === 1)
    assert.deepEqual(asked, [{ kind: 'skill', id: items[1]!.id }])
    await until('the list has the focus', () => document.activeElement?.getAttribute('aria-label') === 'Picked or credited')
  })
})

/* ---------------------------------------------------------------- the question */

describe('the question', () => {
  const open = async (kind: ItemKind = 'prompt', who: Who = 'owner') => {
    const item = newItem(kind)
    const screen = await openPage(kind, item, who)
    await askToDelete()
    return { item, screen }
  }

  for (const kind of ['prompt', 'skill'] as const) {
    it(`says which ${kind}, what it means and that it can't be undone`, async () => {
      const { item } = await open(kind)
      const box = dialog()
      assert.equal(box.getAttribute('role'), 'alertdialog')
      assert.equal(box.getAttribute('aria-label'), `Delete this ${kind}?`)
      assert.equal(box.querySelector('h2')!.textContent, `Delete this ${kind}?`)
      const what = document.getElementById(box.getAttribute('aria-describedby')!)!
      assert.ok(what.textContent!.includes(`“${titleOf(item)}”`))
      assert.match(what.textContent!, /It comes off the site.*This can't be undone\./)
      assert.deepEqual(all('button', box).map(nameOf), ['Cancel', `Delete ${kind}`])
      assert.deepEqual(asked, [])
    })
  }

  it('starts on Cancel, and Tab goes around in it', async () => {
    await open()
    const [cancel, confirm] = all('button', dialog())
    assert.equal(document.activeElement, cancel)
    assert.equal(await press('Tab', { shiftKey: true }), true)
    assert.equal(document.activeElement, confirm)
    assert.equal(await press('Tab'), true)
    assert.equal(document.activeElement, cancel)
    // In between, the browser moves it.
    assert.equal(await press('Tab'), false)
    assert.equal(await press('a'), false)
    // Wherever it has got to: back in.
    ;(document.activeElement as HTMLElement).blur()
    all('div', dialog())[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))
    assert.equal(document.activeElement, cancel)
  })

  it('Cancel, Esc and a click beside it do nothing but close it', async () => {
    const { item, screen } = await open()
    await click(button('Cancel', dialog()))
    noDialog()

    await askToDelete()
    await escape()
    noDialog()

    await askToDelete()
    await click(dialog())
    noDialog()
    // Inside it, a click closes nothing.
    await askToDelete()
    await click(dialog().querySelector('h2')!)
    assert.ok(dialog())

    assert.deepEqual(asked, [])
    assert.match(screen.path(), /^\/p\//)
    assert.ok(!stored.get('up:deleted')?.includes(item.id))
  })

  it('while it is under way it can neither be called off nor asked for twice', async () => {
    let finish = () => undefined as void
    answer = () => new Promise<void>((resolve) => (finish = resolve))
    await open()
    await click(button('Delete prompt', dialog()))
    // (The client says it is under way a moment later, on a timer of its own.)
    await until('it is under way', () => buttons('Deleting…', dialog()).length === 1)
    const busy = button('Deleting…', dialog())
    assert.equal(busy.getAttribute('aria-busy'), 'true')
    await click(busy)
    await click(button('Cancel', dialog()))
    await escape()
    assert.ok(dialog())
    assert.equal(asked.length, 1)
    finish()
    await until('the dialog is closed', () => all('dialog[open]').length === 0)
  })

  it('says what went wrong, stays open, and can be tried again', async () => {
    const { item, screen } = await open('skill')
    answer = async () => {
      throw new Refusal('Only whoever posted a skill can delete it.', 403, 'forbidden')
    }
    await click(button('Delete skill', dialog()))
    await until('it says so', () => dialog().querySelector('[role="alert"]'))
    assert.equal(dialog().querySelector('[role="alert"]')!.textContent, "Couldn't delete it. Only whoever posted a skill can delete it.")
    assert.match(screen.path(), /^\/skills\//)
    assert.ok(!stored.get('up:deleted')?.includes(item.id))
    assert.ok(screen.client.getQueryData(['skill', item.id]))
    answer = async () => undefined
    await click(button('Delete skill', dialog()))
    await until('it is left', () => screen.path() === '/profile')
    assert.equal(asked.length, 2)
  })
})

/* ---------------------------------------------------------------- then */

describe('after it', () => {
  it('its creator is on their profile, an admin on the list it was in; Back doesn’t lead to its page', async () => {
    const places: Array<[ItemKind, Who, string]> = [
      ['prompt', 'owner', '/profile'],
      ['skill', 'owner', '/profile'],
      ['prompt', 'admin', '/'],
      ['skill', 'admin', '/skills'],
    ]
    for (const [kind, who, place] of places) {
      const item = newItem(kind)
      const screen = await openPage(kind, item, who, [
        [['feed', 'popular', 'all'], feed([])],
        [['my-submissions', 'u1'], []],
        [['my-skills', 'u1'], []],
      ])
      await askToDelete()
      await click(button(`Delete ${kind}`, dialog()))
      await until(`${kind}, ${who}: ${place}`, () => screen.path() === place)
      assert.match(document.body.textContent!, new RegExp(`${kind === 'prompt' ? 'Prompt' : 'Skill'} deleted.*off the site for everyone within a minute or two`))
      await act(async () => void (await screen.router.navigate(-1)))
      assert.equal(screen.path(), '/')
      await app.leave()
    }
  })

  it('it is in no list that was read already, and nothing else is missing', async () => {
    const [gone, other] = [prompt(), prompt()]
    const [goneSkill, otherSkill] = [skill({ author }), skill({ author })]
    const now = '2026-12-01T00:00:00.000Z'
    const report = (item: Prompt) => ({ id: item.id, reason: 'x', note: '', createdAt: now, openReportsOnPrompt: 1, prompt: { id: item.id, slug: 's', title: 't', status: 'published', author: { ...author, banned: false } } })
    const queued = (item: Prompt | SkillDetail) => ({ kind: 'title' in item ? 'prompt' : 'skill', submission: { ...item, status: 'pending', createdAt: now, updatedAt: now }, similar: [] })
    const lists: Data = [
      [['feed', 'popular', 'all'], { pages: [{ ...feed([other]).pages[0], total: 2, nextPage: 2 }, { ...feed([gone]).pages[0], total: 2 }], pageParams: [1, 2] }],
      [['feed', 'new', 'writing'], feed([gone, other])],
      [['feed', 'new', 'fun'], feed([other])],
      [['trending', 'week'], [{ ...gone, rank: 1 }, { ...other, rank: 2 }]],
      [['related', other.id], [gone]],
      [['search-index'], { items: [other, gone], generatedAt: now }],
      [['creator', 'tester'], { ...creatorPage([gone, other], [goneSkill, otherSkill]), totals: { ...totals, prompts: 2 } }],
      [['creator', 'nobody'], creatorPage([])],
      [['skills'], [goneSkill, otherSkill]],
      [['my-submissions', 'u1'], [gone, other]],
      [['my-skills', 'u1'], [goneSkill, otherSkill]],
      [['admin-choice', ''], [gone, other, goneSkill, otherSkill].map(curationItem)],
      [['admin-queue'], [queued(gone), queued(other), queued(goneSkill), queued(otherSkill)]],
      [['admin-reports'], [report(gone), report(other)]],
    ]
    const { dropFromLists } = await app.load<{ dropFromLists: (client: unknown, id: string) => void }>('/src/lib/hooks/drop.ts')
    const { client } = await app.show(h('div'), lists)
    const untouched = [client.getQueryData(['feed', 'new', 'fun']), client.getQueryData(['creator', 'nobody'])]
    dropFromLists(client, gone.id)
    dropFromLists(client, goneSkill.id)
    const left = JSON.stringify(client.getQueryCache().getAll().map((query) => query.state.data))
    assert.ok(!left.includes(gone.id) && !left.includes(goneSkill.id), left)
    const read = <T,>(key: unknown[]) => client.getQueryData<T>(key)!
    type Pages = { pages: Array<{ items: Prompt[]; total: number; nextPage: number | null }> }
    assert.deepEqual(
      read<Pages>(['feed', 'popular', 'all']).pages.map(({ items, total, nextPage }) => [items.map(({ id }) => id), total, nextPage]),
      [
        [[other.id], 1, 2],
        [[], 1, null],
      ],
    )
    assert.equal(read<Pages>(['feed', 'new', 'writing']).pages[0]!.total, 1)
    // What doesn't have it isn't even a new object: nothing is drawn again for it.
    assert.deepEqual([client.getQueryData(['feed', 'new', 'fun']), client.getQueryData(['creator', 'nobody'])], untouched)
    assert.equal(client.getQueryData(['feed', 'new', 'fun']), untouched[0])
    assert.equal(client.getQueryData(['creator', 'nobody']), untouched[1])
    const page = read<ReturnType<typeof creatorPage>>(['creator', 'tester'])
    assert.deepEqual([page.prompts.length, page.skills.length, page.totals.prompts], [1, 1, 1])
    for (const key of [['trending', 'week'], ['skills'], ['my-submissions', 'u1'], ['my-skills', 'u1'], ['admin-reports']]) assert.equal(read<unknown[]>(key).length, 1, String(key))
    assert.deepEqual([read<unknown[]>(['admin-choice', '']).length, read<unknown[]>(['admin-queue']).length], [2, 2])
  })

  it('this browser forgets that it saved, liked, copied and opened it, and nothing else', async () => {
    const [gone, other] = [prompt(), prompt()]
    type Local = { likedIds: { add: (p: Prompt) => void }; copiedIds: { add: (p: Prompt) => void; has: (id: string) => boolean }; notePrompt: (p: Prompt, mark?: string) => void; knownIds: () => Set<string> }
    const local = await app.load<Local>('/src/lib/hooks/local.ts')
    for (const item of [gone, other]) {
      local.likedIds.add(item)
      local.copiedIds.add(item)
      local.notePrompt(item, 'opened')
    }
    assert.ok(local.knownIds().has(gone.id))
    const screen = await openPage('prompt', gone, 'owner')
    await askToDelete()
    await click(button('Delete prompt', dialog()))
    await until('it is left', () => screen.path() === '/profile')
    assert.ok(!local.knownIds().has(gone.id) && !local.copiedIds.has(gone.id))
    assert.ok(local.knownIds().has(other.id) && local.copiedIds.has(other.id))
    for (const key of ['up:liked', 'up:copied', 'up:taste']) assert.ok(!stored.get(key)!.includes(gone.id) && stored.get(key)!.includes(other.id), key)
  })

  it('something that was deleted elsewhere in the meantime (404) is deleted', async () => {
    const item = newItem('prompt')
    answer = async () => {
      throw new Refusal('That prompt was not found.', 404, 'not_found')
    }
    const screen = await openPage('prompt', item, 'owner')
    await askToDelete()
    await click(button('Delete prompt', dialog()))
    await until('it is left', () => screen.path() === '/profile')
    assert.ok(stored.get('up:deleted')!.includes(item.id))
  })
})

/* ---------------------------------------------------------------- the two clients */

describe('the live client', () => {
  type Http = { setTokenSource: (source: () => Promise<string | null>) => void; forgetFiles: () => void }
  type Deleted = { markDeleted: (id: string, now?: number) => void; isDeleted: (id: string, now?: number) => boolean }
  let live: Api
  let http: Http
  let deleted: Deleted
  let vite: Awaited<ReturnType<typeof openVite>>
  const sent: Array<{ method: string; url: string; token: string | null }> = []
  let files: Record<string, unknown> = {}
  let status = 200
  const realFetch = globalThis.fetch

  before(async () => {
    vite = await openVite()
    live = (await vite.load<{ liveApi: Api }>('/src/lib/api/live/index.ts')).liveApi
    http = await vite.load<Http>('/src/lib/api/live/http.ts')
    deleted = await vite.load<Deleted>('/src/lib/deleted.ts')
    http.setTokenSource(async () => 'a-token')
    globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
      const { method = 'GET', headers } = init
      sent.push({ method, url, token: new Headers(headers).get('authorization') })
      if (method !== 'GET') return new Response(JSON.stringify(status < 400 ? { ok: true } : { error: { code: 'forbidden', message: 'No.' } }), { status })
      return files[url] ? new Response(JSON.stringify(files[url])) : new Response('', { status: 404 })
    }) as typeof fetch
  })
  after(async () => {
    globalThis.fetch = realFetch
    await vite.close()
  })
  beforeEach(() => {
    sent.length = 0
    status = 200
    http.forgetFiles()
    files = {}
  })

  it('asks the server, signed in, for the one it is; and says what the server said', async () => {
    await live.deleteItem({ kind: 'prompt', id: 'Px1Px1Px1P' })
    await live.deleteItem({ kind: 'skill', id: 'Sx1Sx1Sx1S' })
    assert.deepEqual(sent, [
      { method: 'DELETE', url: '/api/prompts/Px1Px1Px1P', token: 'Bearer a-token' },
      { method: 'DELETE', url: '/api/skills/Sx1Sx1Sx1S', token: 'Bearer a-token' },
    ])
    status = 403
    await assert.rejects(live.deleteItem({ kind: 'skill', id: 'Sx1Sx1Sx1S' }), (error: ApiError) => error.status === 403 && error.message === 'No.')
    http.setTokenSource(async () => null)
    await assert.rejects(live.deleteItem({ kind: 'skill', id: 'Sx1Sx1Sx1S' }), (error: ApiError) => error.status === 401)
    http.setTokenSource(async () => 'a-token')
  })

  it('leaves out what was deleted here, as long as the files still have it', async () => {
    const card = (item: Prompt | SkillDetail) => {
      const { stats: _stats, ...rest } = item
      return rest
    }
    const [gone, kept] = [prompt(), prompt()]
    const [goneSkill, keptSkill] = [skill({ author }), skill({ author })]
    const envelope = { v: 1, generatedAt: '2026-12-01T00:00:00.000Z' }
    files = {
      '/data/feed/popular/all/1.json': { ...envelope, page: 1, pages: 3, total: 42, items: [gone, kept].map(card) },
      '/data/trending/week.json': { ...envelope, items: [{ ...card(gone), rank: 1 }, { ...card(kept), rank: 2 }] },
      [`/data/p/${gone.id}.json`]: { ...envelope, prompt: card(gone), related: [] },
      [`/data/p/${kept.id}.json`]: { ...envelope, prompt: card(kept), related: [card(gone)] },
      '/data/search/index.json': { ...envelope, items: [gone, kept].map(card) },
      '/data/skills/index.json': { ...envelope, items: [goneSkill, keptSkill].map(card) },
      [`/data/skills/${goneSkill.id}.json`]: { ...envelope, skill: card(goneSkill) },
      '/data/u/tester.json': { ...envelope, profile: PROFILE, prompts: [gone, kept].map(card), skills: [goneSkill, keptSkill].map(card), totals },
    }
    const ids = (items: Array<{ id: string }>) => items.map(({ id }) => id)
    const everything = async () => ({
      feed: ids((await live.getFeed({ sort: 'popular', type: 'all', page: 1 })).items),
      trending: ids(await live.getTrending('week')),
      related: ids(await live.getRelated(kept.id)),
      search: ids((await live.getSearchIndex()).items),
      skills: ids(await live.getSkills()),
      creator: ids((await live.getCreator('tester')).prompts),
      theirSkills: ids((await live.getCreator('tester')).skills),
    })
    const both = [gone.id, kept.id]
    const bothSkills = [goneSkill.id, keptSkill.id]
    assert.deepEqual(await everything(), { feed: both, trending: both, related: [gone.id], search: both, skills: bothSkills, creator: both, theirSkills: bothSkills })
    assert.equal((await live.getPrompt(gone.id)).id, gone.id)

    deleted.markDeleted(gone.id)
    deleted.markDeleted(goneSkill.id)
    const one = [kept.id]
    const oneSkill = [keptSkill.id]
    assert.deepEqual(await everything(), { feed: one, trending: one, related: [], search: one, skills: oneSkill, creator: one, theirSkills: oneSkill })
    const page = await live.getFeed({ sort: 'popular', type: 'all', page: 1 })
    assert.deepEqual([page.total, page.nextPage], [41, 2])
    for (const read of [live.getPrompt(gone.id), live.getSkill(goneSkill.id)]) await assert.rejects(read, (error: ApiError) => error.status === 404)
    assert.equal((await live.getPrompt(kept.id)).id, kept.id)
  })

  it('remembers it for a day, whatever state what it kept is in', () => {
    const day = 24 * 3_600_000
    deleted.markDeleted('OldOldOld1', 1_000)
    assert.ok(deleted.isDeleted('OldOldOld1', 1_000 + day - 1))
    assert.ok(!deleted.isDeleted('OldOldOld1', 1_000 + day))
    assert.ok(!deleted.isDeleted('NeverNever'))
    // Newer ones push the old ones out.
    for (let i = 0; i < 250; i++) deleted.markDeleted(`Many${String(i).padStart(6, '0')}`, 2 * day)
    assert.ok(!stored.get('up:deleted')!.includes('OldOldOld1'))
    assert.equal(JSON.parse(stored.get('up:deleted')!).length, 200)
    assert.ok(deleted.isDeleted('Many000249', 2 * day) && !deleted.isDeleted('Many000001', 2 * day))
  })

  it('a damaged list is an empty one', async () => {
    const other = await openVite()
    stored.set('up:deleted', JSON.stringify([null, 1, { id: 3 }, { id: 'GoodGood01', at: Date.now() }, { id: 'x' }]))
    const fresh = await other.load<Deleted>('/src/lib/deleted.ts')
    assert.ok(fresh.isDeleted('GoodGood01') && !fresh.isDeleted('x'))
    stored.set('up:deleted', '"nonsense"')
    const third = await openVite()
    assert.ok(!(await third.load<Deleted>('/src/lib/deleted.ts')).isDeleted('GoodGood01'))
    await other.close()
    await third.close()
    stored.delete('up:deleted')
  })
})

describe('the demo', () => {
  it('deletes what one shared oneself, refuses what others did, and lets its admin delete anything, for good', async () => {
    const vite = await openVite()
    const demo = (await vite.load<{ mockApi: Api }>('/src/lib/api/mock/server.ts')).mockApi
    const sign = (userId: string, isAdmin: boolean) => stored.set('up:demo-session', JSON.stringify({ userId, email: 'a@example.com', name: 'A', isAdmin }))
    const status = (expected: number) => (error: ApiError) => error.status === expected
    try {
      const [seeded] = (await demo.getFeed({ sort: 'popular', type: 'all', page: 1 })).items
      const [seededSkill] = await demo.getSkills()
      await assert.rejects(demo.deleteItem({ kind: 'prompt', id: seeded!.id }), status(401))
      sign('maker', false)
      await demo.createProfile({ handle: 'maker', displayName: 'Maker', bio: '', links: [] })
      const draft = { name: 'my-skill', type: 'coding' as const, whatItDoes: 'Does a thing for a test.', body: '# A skill that is long enough', command: '', requirements: '', images: [] }
      const mine = await demo.submitSkill(draft)
      await assert.rejects(demo.deleteItem({ kind: 'prompt', id: seeded!.id }), status(403))
      await assert.rejects(demo.deleteItem({ kind: 'skill', id: seededSkill!.id }), status(403))
      await assert.rejects(demo.deleteItem({ kind: 'prompt', id: mine.id }), status(404))
      sign('other', false)
      await assert.rejects(demo.deleteItem({ kind: 'skill', id: mine.id }), status(403))
      sign('maker', false)
      await demo.deleteItem({ kind: 'skill', id: mine.id })
      assert.deepEqual(await demo.getMySkills(), [])
      await assert.rejects(demo.deleteItem({ kind: 'skill', id: mine.id }), status(404))

      sign('boss', true)
      await demo.curate({ kind: 'prompt', id: seeded!.id }, { adminChoice: true })
      await demo.deleteItem({ kind: 'prompt', id: seeded!.id })
      await demo.deleteItem({ kind: 'skill', id: seededSkill!.id })
      await assert.rejects(demo.getPrompt(seeded!.id), status(404))
      assert.ok(!(await demo.getSkills()).some(({ id }) => id === seededSkill!.id))
      assert.ok(!JSON.stringify(await demo.getCuration('')).includes(seeded!.id))
      await assert.rejects(demo.deleteItem({ kind: 'prompt', id: seeded!.id }), status(404))
    } finally {
      await vite.close()
    }
  })
})
