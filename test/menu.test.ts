/**
 * The "⋯" on a prompt's and a skill's page: a menu button (WAI-ARIA) with what only some people do behind it. What it says
 * it is, the keys, where the focus goes, who sees which items, and that each item does what its button used to.
 */
import './support/dom.ts'
import assert from 'node:assert/strict'
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import type { Api, ItemKind, Prompt, SkillDetail } from '../src/lib/api/types.ts'
import type { Data } from './support/app.ts'
import { prompt } from './support/prompts.ts'
import { all, button, buttons, click, nameOf, openScreen, press, settle, until } from './support/screen.ts'
import { credit, skill } from './support/skills.ts'
import { stored } from './support/vite.ts'

let app: Awaited<ReturnType<typeof openScreen>>
let api: Api
/** What the admin changed, through the demo's server. */
let curated: unknown[] = []
before(async () => {
  app = await openScreen()
  api = (await app.load<{ mockApi: Api }>('/src/lib/api/mock/server.ts')).mockApi
  api.curate = async (item, change) => {
    curated.push({ item, change })
  }
})
after(async () => {
  await app.close()
})
beforeEach(() => {
  curated = []
})
afterEach(async () => {
  await app.leave()
  stored.delete('up:demo-session')
})

type Who = 'nobody' | 'stranger' | 'owner' | 'admin' | 'owner and admin' | 'says admin'
const author = { handle: 'tester', displayName: 'Tester' }
const PROFILE = { handle: 'tester', displayName: 'Tester', bio: '', links: [], joinedAt: '2026-10-01T00:00:00.000Z' }

/** Signed in as. `tester` posted everything here. "says admin": the browser's session says so, the server doesn't. */
function as(who: Who): Data {
  if (who === 'nobody') return []
  stored.set('up:demo-session', JSON.stringify({ userId: 'u1', email: 'someone@example.com', name: 'Someone', isAdmin: who === 'says admin' }))
  const profile = { ...PROFILE, handle: who.startsWith('owner') ? 'tester' : 'somebody.else' }
  return [[['me', 'u1'], { profile, isAdmin: who === 'admin' || who === 'owner and admin' }]]
}

const totals = { prompts: 1, likes: 0, copies: 0, impressions: 0, used: 0 }
function page(kind: ItemKind, item: Prompt | SkillDetail, who: Who) {
  const data: Data =
    kind === 'prompt'
      ? [
          [['prompt', item.id], item],
          [['related', item.id], []],
          [['creator', 'tester'], { profile: PROFILE, prompts: [item], skills: [], totals, makes: [], badges: [] }],
        ]
      : [
          [['skill', item.id], item],
          [['skills'], [item]],
        ]
  const path = `${kind === 'prompt' ? '/p' : '/skills'}/${item.slug}-${item.id}`
  return app.open(path, [...data, ...as(who)])
}
const newItem = (kind: ItemKind, extra: Partial<Prompt & SkillDetail> = {}): Prompt | SkillDetail =>
  kind === 'prompt' ? { ...prompt(), ...(extra as Partial<Prompt>) } : skill({ author, credit: undefined, adminChoice: undefined, ...(extra as Partial<SkillDetail>) })

const MORE = 'More actions'
const menu = () => document.querySelector<HTMLElement>('[role="menu"]')
const items = () => all('[role^="menuitem"]', menu() ?? document.createElement('div'))
/** What the menu offers, in order, as it says it; a switch with its state. */
const offered = () => items().map((item) => (item.getAttribute('role') === 'menuitemcheckbox' ? `${nameOf(item)} [${item.getAttribute('aria-checked')}]` : nameOf(item)))
const open = () => click(button(MORE))

/* ---------------------------------------------------------------- what it is */

describe('the "⋯" button', () => {
  it('says what it is: a button called "More actions" with a menu, closed, and nothing in the page until it opens', async () => {
    await page('prompt', newItem('prompt'), 'nobody')
    const more = button(MORE)
    assert.equal(more.getAttribute('aria-haspopup'), 'menu')
    assert.equal(more.getAttribute('aria-expanded'), 'false')
    assert.equal(more.getAttribute('aria-controls'), null)
    assert.equal(more.getAttribute('title'), MORE)
    assert.equal(menu(), null)
  })

  it('opens its menu, which says whose it is, and puts the focus on the first item', async () => {
    await page('prompt', newItem('prompt'), 'admin')
    await open()
    const more = button(MORE)
    assert.equal(more.getAttribute('aria-expanded'), 'true')
    assert.equal(more.getAttribute('aria-controls'), menu()!.id)
    assert.equal(menu()!.getAttribute('aria-labelledby'), more.id)
    assert.equal(document.activeElement, items()[0])
    // Items are not stops of their own for Tab: the arrows go between them.
    assert.ok(items().every((item) => item.getAttribute('tabindex') === '-1'))
  })

  it('a second press closes it again', async () => {
    await page('prompt', newItem('prompt'), 'admin')
    await open()
    await open()
    assert.equal(menu(), null)
    assert.equal(button(MORE).getAttribute('aria-expanded'), 'false')
  })
})

/* ---------------------------------------------------------------- the keys */

describe('the keys', () => {
  beforeEach(async () => {
    await page('prompt', newItem('prompt'), 'admin')
  })

  it('Arrow Down and Up go round the items; Home and End go to the ends', async () => {
    await open()
    const list = items()
    assert.ok(list.length > 3)
    await press('ArrowDown')
    assert.equal(document.activeElement, list[1])
    await press('ArrowUp')
    await press('ArrowUp')
    assert.equal(document.activeElement, list.at(-1), 'from the first, up is the last')
    await press('ArrowDown')
    assert.equal(document.activeElement, list[0], 'from the last, down is the first')
    await press('End')
    assert.equal(document.activeElement, list.at(-1))
    await press('Home')
    assert.equal(document.activeElement, list[0])
  })

  it('a letter goes to the next item that starts with it', async () => {
    await open()
    await press('t')
    assert.equal(nameOf(document.activeElement!), 'Take down “' + document.querySelector('h1')!.textContent + '”')
  })

  it('on the button, Arrow Down opens it on its first item and Arrow Up on its last', async () => {
    button(MORE).focus()
    assert.equal(await press('ArrowDown'), true)
    assert.equal(document.activeElement, items()[0])
    await press('Escape')
    assert.equal(await press('ArrowUp'), true)
    assert.equal(document.activeElement, items().at(-1))
  })

  it('Esc closes it and the focus is back on the button; so does Tab', async () => {
    for (const key of ['Escape', 'Tab']) {
      await open()
      assert.equal(await press(key), true, key)
      assert.equal(menu(), null, key)
      assert.equal(document.activeElement, button(MORE), key)
      assert.equal(button(MORE).getAttribute('aria-expanded'), 'false', key)
    }
  })

  it('a click anywhere else closes it, and leaves the focus alone', async () => {
    await open()
    document.querySelector('h1')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await settle()
    assert.equal(menu(), null)
  })
})

/* ---------------------------------------------------------------- who sees what */

describe('who sees what', () => {
  const title = (item: Prompt | SkillDetail) => ('title' in item ? item.title : item.name)

  it("on a prompt's page: everybody may report it, its poster may delete it, the admin has the controls", async () => {
    const seen: Record<string, string[] | null> = {}
    for (const who of ['nobody', 'stranger', 'says admin', 'owner', 'admin', 'owner and admin'] as const) {
      const item = newItem('prompt', { images: [] })
      await page('prompt', item, who)
      if (buttons(MORE).length) await open()
      seen[who] = buttons(MORE).length ? offered().map((name) => name.replace(`“${title(item)}”`, '“…”')) : null
      await app.leave()
      stored.delete('up:demo-session')
    }
    const admin = ['Admin choice [false]', 'Add credit', 'Add images', 'Take down “…”']
    assert.deepEqual(seen, {
      nobody: ['Report “…”'],
      stranger: ['Report “…”'],
      // The browser's word isn't enough: only the server's.
      'says admin': ['Report “…”'],
      owner: ['Delete “…”'],
      admin: ['Report “…”', ...admin, 'Delete “…”'],
      'owner and admin': ['Delete “…”', ...admin],
    })
  })

  it("on a skill's page: nothing to report, so nobody but its poster and the admin has the button", async () => {
    const seen: Record<string, string[] | null> = {}
    for (const who of ['nobody', 'stranger', 'owner', 'admin'] as const) {
      const item = newItem('skill')
      await page('skill', item, who)
      if (buttons(MORE).length) await open()
      seen[who] = buttons(MORE).length ? offered().map((name) => name.replace(`“${title(item)}”`, '“…”')) : null
      await app.leave()
      stored.delete('up:demo-session')
    }
    assert.deepEqual(seen, {
      nobody: null,
      stranger: null,
      owner: ['Delete “…”'],
      admin: ['Admin choice [false]', 'Add credit', 'Add images', 'Take down “…”', 'Delete “…”'],
    })
  })

  it('says what there is: the flag that is on, the credit to edit, how many images', async () => {
    const item = newItem('prompt', { adminChoice: true, credit: credit(), images: [1, 2].map((n) => ({ url: `/${n}.webp`, width: 10, height: 10, role: 'result' as const, alt: '' })) })
    await page('prompt', item, 'admin')
    await open()
    assert.deepEqual(offered().slice(1, 4), ['Admin choice [true]', 'Edit credit', 'Images (2)'])
    // The admin's items are a group of their own, after a line.
    const groups = all('[role="group"]', menu()!)
    assert.deepEqual(
      groups.map((group) => group.getAttribute('aria-label')),
      [null, 'Admin'],
    )
    assert.equal(all('[role="separator"]', menu()!).length, 1)
  })
})

/* ---------------------------------------------------------------- what the items do */

describe('an item', () => {
  it('closes the menu and opens its dialog; closed, the dialog gives the focus back to "⋯"', async () => {
    const item = newItem('prompt') as Prompt
    await page('prompt', item, 'admin')
    for (const [name, dialog] of [
      ['Add credit', 'Add a credit'],
      ['Add images', `Images of “${item.title}”`],
      [`Take down “${item.title}”`, 'Take this prompt down?'],
      [`Delete “${item.title}”`, 'Delete this prompt?'],
      [`Report “${item.title}”`, 'Report this prompt'],
    ]) {
      await open()
      await click(items().find((element) => nameOf(element) === name)!)
      await until(`${name}: its dialog`, () => all('dialog[open]').length === 1)
      assert.equal(menu(), null, name)
      assert.equal(all('dialog[open]')[0]!.getAttribute('aria-label'), dialog, name)
      // Esc (what the browser tells the dialog): nothing is done, and the focus is on "⋯" again.
      all('dialog[open]')[0]!.dispatchEvent(new Event('cancel', { cancelable: true }))
      await until(`${name}: closed`, () => all('dialog[open]').length === 0)
      assert.equal(document.activeElement, button(MORE), name)
    }
    assert.deepEqual(curated, [])
  })

  it('Admin choice is a switch: it turns the flag over at once, and says so', async () => {
    const item = newItem('prompt', { adminChoice: true })
    await page('prompt', item, 'admin')
    await open()
    const flag = items().find((element) => element.getAttribute('role') === 'menuitemcheckbox')!
    assert.equal(flag.getAttribute('aria-checked'), 'true')
    await click(flag)
    await until('it was asked', () => curated.length === 1)
    assert.deepEqual(curated, [{ item: { kind: 'prompt', id: item.id }, change: { adminChoice: false } }])
    await until('it says so', () => /No longer an Admin choice/.test(document.body.textContent!))
    assert.equal(menu(), null)
  })
})
