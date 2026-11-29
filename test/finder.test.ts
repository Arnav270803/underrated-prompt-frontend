/** The prompt finder's logic: src/lib/finder.ts. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { PROMPT_TYPES, TOOLS } from '../src/contract/catalog.ts'
import type { TypeFilter } from '../src/lib/api/types.ts'
import {
  describeAnswers,
  differences,
  feedOf,
  type FinderAnswers,
  fits,
  hasAnswers,
  MAKE_OPTIONS,
  makeOfType,
  parseAnswers,
  pickSurprise,
  sift,
  TIME_OPTIONS,
  timeOf,
  toolsIn,
  withAnswers,
  worksWith,
} from '../src/lib/finder.ts'
import { ids, prompt } from './support/prompts.ts'

const parse = (search: string) => parseAnswers(new URLSearchParams(search))
const search = (answers: FinderAnswers, from = '') => withAnswers(new URLSearchParams(from), answers).toString()
const sized = (chars: number, blanks: number) => timeOf({ body: 'x'.repeat(chars), variables: Array.from({ length: blanks }, (_, i) => `b${i}`) })

describe('question 1: what you want to make', () => {
  it('has the six answers of the design, in its order', () => {
    assert.deepEqual(
      MAKE_OPTIONS.map((o) => o.label),
      ['Make an image or video', 'Write something', 'Build or fix code', 'Make music or sound', 'Learn something', 'Get work done'],
    )
  })

  it('maps onto the site’s categories, each at most once; fun and other are reached by skipping', () => {
    const covered = MAKE_OPTIONS.flatMap((o) => o.types)
    assert.equal(new Set(covered).size, covered.length)
    assert.deepEqual(
      PROMPT_TYPES.filter((type) => !covered.includes(type)),
      ['fun', 'other'],
    )
  })

  it('starts from the type chip the grid is on', () => {
    assert.equal(makeOfType('video'), 'image')
    assert.equal(makeOfType('business'), 'work')
    assert.equal(makeOfType('fun'), undefined)
    assert.equal(makeOfType('all'), undefined)
  })
})

describe('question 2: which tool', () => {
  it('offers only tools the prompts name, most used first', () => {
    const prompts = [prompt({ tools: ['Flux', 'Ideogram'] }), prompt({ tools: ['Flux'] }), prompt({ tools: ['Sora'] }), prompt({ tools: ['Sora', 'Flux'] })]
    assert.deepEqual(toolsIn(prompts), ['Flux', 'Sora', 'Ideogram'])
    assert.deepEqual(toolsIn([]), [])
  })

  it('counts a prompt once per tool and keeps the catalog’s order on a tie', () => {
    assert.deepEqual(toolsIn([prompt({ tools: ['Claude', 'Claude', 'Claude'] }), prompt({ tools: ['ChatGPT'] }), prompt({ tools: ['ChatGPT'] })]), ['ChatGPT', 'Claude'])
    assert.deepEqual(toolsIn([prompt({ tools: ['Claude', 'ChatGPT'] })]), ['ChatGPT', 'Claude'])
  })

  it('never offers a tool the address cannot hold', () => {
    assert.deepEqual(toolsIn([prompt({ tools: ['Skynet', 'Veo'] })]), ['Veo'])
  })

  it('"Any chatbot" works with every chatbot, and the other way round', () => {
    const anyBot = { tools: ['Any chatbot'] }
    for (const bot of ['ChatGPT', 'Claude', 'Gemini', 'Grok', 'DeepSeek', 'Perplexity']) {
      assert.ok(worksWith(anyBot, bot))
      assert.ok(worksWith({ tools: [bot] }, 'Any chatbot'))
    }
    assert.ok(!worksWith(anyBot, 'Midjourney'))
    assert.ok(!worksWith({ tools: ['Suno'] }, 'Any chatbot'))
    assert.ok(worksWith({ tools: ['Suno'] }, undefined))
  })
})

describe('question 3: how much time', () => {
  it('is Quick, Medium or Deep', () => {
    assert.deepEqual(
      TIME_OPTIONS.map((o) => o.label),
      ['Quick', 'Medium', 'Deep'],
    )
  })

  it('goes by length: 20 characters a second', () => {
    assert.equal(sized(20, 0), 'quick')
    assert.equal(sized(900, 0), 'quick') // 45 s
    assert.equal(sized(901, 0), 'medium')
    assert.equal(sized(2400, 0), 'medium') // 120 s
    assert.equal(sized(2401, 0), 'deep')
    assert.equal(sized(8000, 0), 'deep')
  })

  it('and by blanks: 20 seconds each', () => {
    assert.equal(sized(500, 1), 'quick') // 25 + 20
    assert.equal(sized(501, 1), 'medium')
    assert.equal(sized(300, 2), 'medium')
    assert.equal(sized(400, 5), 'medium') // 20 + 100
    assert.equal(sized(401, 5), 'deep')
    assert.equal(sized(20, 6), 'deep')
  })

  it('more text or more blanks never makes a prompt quicker', () => {
    const order = ['quick', 'medium', 'deep']
    for (let chars = 20; chars <= 4000; chars += 60)
      for (let blanks = 0; blanks < 8; blanks++) {
        assert.ok(order.indexOf(sized(chars + 60, blanks)) >= order.indexOf(sized(chars, blanks)))
        assert.ok(order.indexOf(sized(chars, blanks + 1)) >= order.indexOf(sized(chars, blanks)))
      }
  })

  it('puts real prompts in every bucket (the backend’s demo prompts)', (t) => {
    let seed: Array<{ body: string }>
    try {
      const file = JSON.parse(readFileSync(new URL('../../backend/src/dev/seed/prompts.json', import.meta.url), 'utf8'))
      seed = Array.isArray(file) ? file : file.prompts
    } catch {
      t.skip('the backend repo is not next to this one')
      return
    }
    const counts = { quick: 0, medium: 0, deep: 0 }
    for (const { body } of seed) counts[timeOf({ body, variables: [...new Set(body.match(/\{\{[^}]+\}\}/g) ?? [])] })]++
    for (const count of Object.values(counts)) assert.ok(count > 0, JSON.stringify(counts))
  })
})

describe('answers in the address', () => {
  const everyAnswer = (): FinderAnswers[] => {
    const all: FinderAnswers[] = []
    for (const make of [undefined, ...MAKE_OPTIONS.map((o) => o.id)])
      for (const tool of [undefined, ...TOOLS])
        for (const time of [undefined, ...TIME_OPTIONS.map((o) => o.id)]) {
          const answers: FinderAnswers = {}
          if (make) answers.make = make
          if (tool) answers.tool = tool
          if (time) answers.time = time
          all.push(answers)
        }
    return all
  }

  it('round-trip, whatever was answered', () => {
    for (const answers of everyAnswer()) {
      assert.deepEqual(parse(search(answers)), answers)
      assert.equal(hasAnswers(answers), search(answers) !== '')
    }
  })

  it('read well', () => {
    assert.equal(search({ make: 'image', tool: 'GPT Image', time: 'quick' }), 'make=image&tool=gpt-image&time=quick')
  })

  it('leave the type, the sort and everything else alone', () => {
    assert.equal(search({ time: 'deep' }, 'sort=underrated&type=coding&make=image&tool=flux'), 'sort=underrated&type=coding&time=deep')
    assert.equal(search({}, 'sort=new&make=image&tool=flux&time=quick'), 'sort=new')
  })

  it('unknown values count as skipped', () => {
    assert.deepEqual(parse('make=toast&tool=skynet&time=forever'), {})
    assert.deepEqual(parse('make=IMAGE&time='), {})
    assert.deepEqual(parse('make=__proto__&tool=constructor&time=toString'), {})
  })

  it('the first links (/find?ai=…) still name the tool', () => {
    assert.deepEqual(parse('make=image&ai=midjourney&want=gem'), { make: 'image', tool: 'Midjourney' })
    assert.deepEqual(parse('tool=flux&ai=midjourney'), { tool: 'Flux' })
  })

  it('are described in a few words', () => {
    assert.equal(describeAnswers({ make: 'image', tool: 'Midjourney', time: 'quick' }), 'image or video, Midjourney, quick')
    assert.equal(describeAnswers({ tool: 'Claude' }), 'Claude')
    assert.equal(describeAnswers({}), '')
  })
})

describe('the list to filter', () => {
  it('is the type’s own feed when the first answer is one type, All when it is two', () => {
    assert.equal(feedOf({ make: 'code' }, 'all'), 'coding')
    assert.equal(feedOf({ make: 'image' }, 'all'), 'all')
    assert.equal(feedOf({ make: 'work' }, 'image'), 'all')
  })

  it('is the grid’s own when the first question was skipped', () => {
    for (const type of ['all', ...PROMPT_TYPES] as TypeFilter[]) assert.equal(feedOf({ tool: 'Claude', time: 'deep' }, type), type)
  })

  it("is the admin's picks, of every type, where only those are wanted", () => {
    for (const type of ['all', ...PROMPT_TYPES] as TypeFilter[]) {
      assert.equal(feedOf({}, type, true), 'choice')
      assert.equal(feedOf({ make: 'code', tool: 'Claude' }, type, true), 'choice')
    }
  })

  it('always holds every prompt that fits', () => {
    const site = PROMPT_TYPES.map((type) => prompt({ type }))
    for (const { id, types } of MAKE_OPTIONS) {
      const feed = feedOf({ make: id }, 'all')
      const listed = site.filter((p) => feed === 'all' || p.type === feed)
      assert.deepEqual(
        listed.filter((p) => fits(p, { make: id })).map((p) => p.type).sort(),
        [...types].sort(),
      )
    }
  })
})

describe('what fits', () => {
  const quickPhoto = prompt({ type: 'image', tools: ['Midjourney'] })
  const slowPhoto = prompt({ type: 'image', tools: ['Midjourney'], variables: ['a', 'b', 'c'] })
  const film = prompt({ type: 'video', tools: ['Sora'], variables: ['a', 'b', 'c'] })
  const email = prompt({ type: 'writing', tools: ['ChatGPT'] })
  const notes = prompt({ type: 'productivity', tools: ['Any chatbot'] })
  const feed = [email, slowPhoto, film, notes, quickPhoto]

  it('has the kind, the tool and the time', () => {
    const answers: FinderAnswers = { make: 'image', tool: 'Midjourney', time: 'quick' }
    assert.deepEqual(ids(sift(feed, answers).fitting), [quickPhoto.id])
    for (const p of feed) assert.equal(fits(p, answers), p === quickPhoto)
  })

  it('keeps the feed’s order', () => {
    assert.deepEqual(ids(sift(feed, { make: 'image' }).fitting), [slowPhoto.id, film.id, quickPhoto.id])
    assert.deepEqual(ids(sift([...feed].reverse(), { make: 'image' }).fitting), [quickPhoto.id, film.id, slowPhoto.id])
  })

  it('nothing answered: everything fits', () => {
    assert.deepEqual(ids(sift(feed, {}).fitting), ids(feed))
    assert.deepEqual(sift(feed, {}).close, [])
  })

  it('a list with every type in it keeps to the chosen one; the first answer takes its place', () => {
    assert.deepEqual(ids(sift(feed, {}, 'video').fitting), [film.id])
    assert.deepEqual(ids(sift(feed, { time: 'quick' }, 'image').fitting), [quickPhoto.id])
    assert.deepEqual(ids(sift(feed, { time: 'quick' }, 'image').close), [slowPhoto.id])
    assert.deepEqual(ids(sift(feed, { make: 'write' }, 'image').fitting), [email.id])
    assert.deepEqual(sift(feed, {}, 'fun'), { fitting: [], close: [] })
  })

  it('a prompt that names no tool says so', () => {
    const bare = prompt({ tools: [] })
    assert.equal(worksWith(bare, 'Suno'), false)
    assert.deepEqual(differences(bare, { tool: 'Suno' }), ['Names no tool'])
    assert.deepEqual(differences(bare, {}), [])
  })

  it('close prompts are of the right kind, fewest misses first, and say what differs', () => {
    const answers: FinderAnswers = { make: 'image', tool: 'Midjourney', time: 'quick' }
    const { close } = sift(feed, answers)
    assert.deepEqual(ids(close), [slowPhoto.id, film.id])
    assert.deepEqual(differences(slowPhoto, answers), ['Medium'])
    assert.deepEqual(differences(film, answers), ['Made for Sora', 'Medium'])
    assert.deepEqual(differences(quickPhoto, answers), [])
    assert.deepEqual(differences(prompt({ tools: ['Flux', 'Veo', 'Kling'] }), { tool: 'Suno' }), ['Made for Flux and Veo'])
  })

  it('every prompt of the kind is in exactly one group, the others in none', () => {
    for (const make of [undefined, ...MAKE_OPTIONS.map((o) => o.id)])
      for (const tool of [undefined, 'Claude', 'Sora'])
        for (const time of [undefined, ...TIME_OPTIONS.map((o) => o.id)]) {
          const answers: FinderAnswers = { make, tool, time }
          const { fitting, close } = sift(feed, answers)
          const found = ids([...fitting, ...close])
          assert.equal(new Set(found).size, found.length)
          const kind = make ? feed.filter((p) => MAKE_OPTIONS.find((o) => o.id === make)!.types.includes(p.type)) : feed
          assert.deepEqual([...found].sort(), ids(kind).sort())
          assert.deepEqual(ids(fitting), ids(feed.filter((p) => fits(p, answers))))
        }
  })

  it('stays fast with a large feed (10,000 prompts)', () => {
    const many = Array.from({ length: 10_000 }, (_, i) => prompt({ type: PROMPT_TYPES[i % 10], tools: [TOOLS[i % TOOLS.length]!] }))
    const start = performance.now()
    sift(many, { make: 'image', tool: 'Flux', time: 'quick' })
    toolsIn(many)
    assert.ok(performance.now() - start < 500)
  })
})

describe('surprise me', () => {
  const feed = Array.from({ length: 30 }, (_, i) => prompt({ id: `S${String(i).padStart(9, '0')}` }))

  it('picks among the ten most underrated this browser does not know', () => {
    const known = new Set(ids(feed.slice(0, 5)))
    for (const r of [0, 0.25, 0.5, 0.999999]) assert.ok(ids(feed.slice(5, 15)).includes(pickSurprise(feed, known, () => r)!.id))
  })

  it('starts again when it knows them all', () => {
    assert.equal(pickSurprise(feed, new Set(ids(feed)), () => 0)?.id, feed[0]!.id)
  })

  it('has nothing to offer on an empty site', () => {
    assert.equal(pickSurprise([], new Set()), null)
  })
})
