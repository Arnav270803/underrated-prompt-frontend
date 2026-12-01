/** What the two clients do for credits, Admin choice and skills: the real backend's (src/lib/api/live) and the demo's (…/mock). */
import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import type { Api, CurationChange } from '../src/lib/api/types.ts'
import { toCreditInput } from '../src/lib/credit.ts'
import { openVite, stored } from './support/vite.ts'
import { credit, skill } from './support/skills.ts'

let vite: Awaited<ReturnType<typeof openVite>>
let live: Api
let demo: Api
before(async () => {
  vite = await openVite()
  live = (await vite.load<{ liveApi: Api }>('/src/lib/api/live/index.ts')).liveApi
  demo = (await vite.load<{ mockApi: Api }>('/src/lib/api/mock/server.ts')).mockApi
  const http = await vite.load<{ setTokenSource: (source: () => Promise<string>) => void }>('/src/lib/api/live/http.ts')
  http.setTokenSource(async () => 'a-token')
})
after(async () => {
  await vite.close()
})

/* ---------------------------------------------------------------- the real one */

interface Asked {
  method: string
  url: string
  body: unknown
  token: string | null
}
const asked: Asked[] = []
/** Whether what came back was read, or put away. */
const replies: Array<{ url: string; reply: Response; cancelled: boolean }> = []
/** What there is to fetch, by its address. Everything else is missing. */
let files: Record<string, unknown> = {}

const { stats: _stats, body: _body, install: _install, caveats: _caveats, ...card } = skill({ name: 'logo-design' })
const envelope = { v: 1, generatedAt: '2026-11-29T00:00:00.000Z' }

beforeEach(async () => {
  asked.length = 0
  replies.length = 0
  stored.clear()
  globalThis.fetch = (async (input: string, init: RequestInit = {}) => {
    const { method = 'GET', body, headers } = init
    const token = new Headers(headers).get('authorization')
    asked.push({ method, url: input, body: body ? JSON.parse(String(body)) : undefined, token })
    const file = files[input]
    const reply = new Response(JSON.stringify(file ?? (method === 'GET' ? { error: {} } : { ok: true })), { status: file || method !== 'GET' ? 200 : 404 })
    const entry = { url: input, reply, cancelled: false }
    const { cancel } = reply.body!
    reply.body!.cancel = (reason) => {
      entry.cancelled = true
      return cancel.call(reply.body, reason)
    }
    replies.push(entry)
    return reply
  }) as typeof fetch
  const http = await vite.load<{ forgetFiles: () => void }>('/src/lib/api/live/http.ts')
  http.forgetFiles()
  files = {}
})

describe('the live client', () => {
  it('reads the list of skills and their counters from the CDN, [used, impressions]', async () => {
    files = {
      '/data/skills/index.json': { ...envelope, items: [card] },
      '/data/stats/skills.json': { ...envelope, skills: { [card.id]: [7, 120] } },
    }
    assert.deepEqual(await live.getSkills(), [{ ...card, stats: { used: 7, impressions: 120 } }])
    assert.deepEqual(asked.map(({ method, url }) => `${method} ${url}`).sort(), ['GET /data/skills/index.json', 'GET /data/stats/skills.json'])
  })

  it('a site without skills yet (no file) has none, and no error', async () => {
    assert.deepEqual(await live.getSkills(), [])
  })

  it('reads one skill, or says it is not there', async () => {
    const detail = { ...card, body: '# All of it', install: [{ label: 'CLI', command: 'x' }], caveats: ['One'] }
    files = { [`/data/skills/${card.id}.json`]: { ...envelope, skill: detail } }
    const found = await live.getSkill(card.id)
    assert.deepEqual([found.body, found.install, found.caveats, found.credit], [detail.body, detail.install, detail.caveats, credit()])
    await assert.rejects(live.getSkill('ZZZZZZZZZZ'), (error: { status?: number }) => error.status === 404)
    // Nothing that came back is left unread: the request would stay open.
    assert.ok(replies.length > 0 && replies.every(({ reply, cancelled }) => reply.bodyUsed || cancelled))
    assert.ok(replies.some(({ url, cancelled }) => url === '/data/skills/ZZZZZZZZZZ.json' && cancelled))
  })

  it("reads the admin's picks as a list of their own; a credit and the badge come with a card", async () => {
    const item = {
      id: 'Px1Px1Px1P',
      slug: 'one',
      title: 'One',
      type: 'fun',
      whatItDoes: 'x',
      body: 'x',
      variables: [],
      tools: [],
      tags: [],
      images: [],
      author: { handle: 'underrated', displayName: 'Underrated Prompts' },
      credit: credit(),
      adminChoice: true,
      publishedAt: envelope.generatedAt,
    }
    const { credit: _c, adminChoice: _a, ...plain } = item
    files = {
      '/data/feed/new/choice/2.json': { ...envelope, sort: 'new', type: 'choice', page: 2, pages: 3, total: 42, items: [item, { ...plain, id: 'Px2Px2Px2P' }] },
    }
    const page = await live.getFeed({ sort: 'new', type: 'choice', page: 2 })
    assert.deepEqual([page.total, page.nextPage], [42, 3])
    assert.deepEqual(
      page.items.map(({ adminChoice, credit: whose }) => [adminChoice, whose]),
      [
        [true, credit()],
        [undefined, undefined],
      ],
    )
    // (Before the first one is picked, the list isn't there.)
    assert.deepEqual((await live.getFeed({ sort: 'popular', type: 'choice', page: 1 })).items, [])
  })

  it("a creator's file from before skills has none", async () => {
    files = { '/data/u/ann.json': { ...envelope, profile: { handle: 'ann' }, prompts: [] } }
    assert.deepEqual((await live.getCreator('ann')).skills, [])
    files = {
      '/data/u/underrated.json': { ...envelope, profile: { handle: 'underrated' }, prompts: [], skills: [card] },
      '/data/stats/skills.json': { ...envelope, skills: { [card.id]: [7, 120] } },
    }
    assert.deepEqual((await live.getCreator('underrated')).skills, [{ ...card, stats: { used: 7, impressions: 120 } }])
  })

  it('switches the flag, edits and removes a credit, and takes a skill down: signed in, at the admin API', async () => {
    const input = toCreditInput(credit())
    await live.curate({ kind: 'prompt', id: 'Px1Px1Px1P' }, { adminChoice: true })
    await live.curate({ kind: 'skill', id: card.id }, { credit: input })
    await live.curate({ kind: 'skill', id: card.id }, { credit: null })
    await live.removeSkill(card.id, 'Not wanted')
    assert.deepEqual(asked, [
      { method: 'PATCH', url: '/api/admin/prompts/Px1Px1Px1P', body: { adminChoice: true }, token: 'Bearer a-token' },
      { method: 'PATCH', url: `/api/admin/skills/${card.id}`, body: { credit: input }, token: 'Bearer a-token' },
      { method: 'PATCH', url: `/api/admin/skills/${card.id}`, body: { credit: null }, token: 'Bearer a-token' },
      { method: 'POST', url: `/api/admin/skills/${card.id}/remove`, body: { reason: 'Not wanted' }, token: 'Bearer a-token' },
    ])
  })

  it("sends what the server's own check takes", async () => {
    type Check = { safeParse: (input: unknown) => { success: boolean } }
    const { curationRequest } = await vite.load<{ curationRequest: Check }>('/src/contract/schemas.ts')
    const takes = (change: CurationChange) => curationRequest.safeParse(change).success
    assert.ok(takes({ adminChoice: false }))
    assert.ok(takes({ credit: null }))
    assert.ok(takes({ credit: toCreditInput(credit()) }))
    assert.ok(takes({ adminChoice: true, credit: toCreditInput({ authors: [{ name: 'Ben Camp' }] }) }))
    // A form with no author in it is turned down.
    assert.ok(!takes({ credit: toCreditInput(null) }))
  })

  it("asks for the admin's list, and for what matches", async () => {
    files = { '/api/admin/choice': { items: [] }, '/api/admin/choice?q=a%20%26%20b': { items: [{ id: 'x' }] } }
    assert.deepEqual(await live.getCuration(''), [])
    assert.deepEqual(await live.getCuration('a & b'), [{ id: 'x' }])
    assert.ok(asked.every(({ token }) => token === 'Bearer a-token'))
  })
})

/* ---------------------------------------------------------------- the demo */

describe('the demo', () => {
  const asAdmin = () => stored.set('up:demo-session', JSON.stringify({ userId: 'u1', email: 'a@example.com', name: 'A', isAdmin: true }))

  it('has picks, credits and skills to look at', async () => {
    const picks = await demo.getFeed({ sort: 'popular', type: 'choice', page: 1 })
    assert.ok(picks.items.length >= 2 && picks.items.every((item) => item.adminChoice))
    assert.ok(picks.items.some((item) => item.credit))
    const skills = await demo.getSkills()
    assert.ok(skills.length >= 3)
    const detail = await demo.getSkill(skills[0]!.id)
    assert.ok(detail.body && detail.install.length && detail.credit)
    // What was posted for somebody else is on the account's page, and no badge of its own.
    const account = await demo.getCreator('underrated')
    assert.deepEqual([account.skills.length, account.makes, account.badges], [skills.length, [], []])
  })

  it('lets its admin switch the flag and edit the credit, on prompts and skills, and take a skill down', async () => {
    await assert.rejects(demo.curate({ kind: 'prompt', id: 'k7Qp2xRm4T' }, { adminChoice: true }))
    asAdmin()
    const prompt = await demo.getPrompt('k7Qp2xRm4T')
    assert.equal(prompt.adminChoice, undefined)
    await demo.curate({ kind: 'prompt', id: prompt.id }, { adminChoice: true })
    await demo.curate({ kind: 'prompt', id: prompt.id }, { credit: toCreditInput({ authors: [{ name: 'Ben Camp' }] }) })
    const changed = await demo.getPrompt(prompt.id)
    assert.deepEqual([changed.adminChoice, changed.credit], [true, { authors: [{ name: 'Ben Camp' }] }])
    assert.ok((await demo.getFeed({ sort: 'new', type: 'choice', page: 1 })).items.some(({ id }) => id === prompt.id))
    assert.ok((await demo.getCuration('')).some(({ id, kind }) => id === prompt.id && kind === 'prompt'))

    const [first] = await demo.getSkills()
    await demo.curate({ kind: 'skill', id: first!.id }, { adminChoice: false })
    assert.equal((await demo.getSkill(first!.id)).adminChoice, undefined)
    assert.deepEqual(
      (await demo.getCuration(first!.name)).map(({ id, adminChoice }) => [id, adminChoice]),
      [[first!.id, false]],
    )
    await demo.removeSkill(first!.id, 'Not wanted')
    await assert.rejects(demo.getSkill(first!.id))
  })
})
