/** The prompt finder's logic: src/lib/finder.ts. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { PROMPT_TYPES, TOOLS } from '../src/contract/catalog.ts'
import {
  answersSearch,
  type FinderAnswers,
  findPrompts,
  MAKE_OPTIONS,
  matchReasons,
  parseAnswers,
  pickSurprise,
  toolOptions,
  WANT_OPTIONS,
  worksWith,
} from '../src/lib/finder.ts'
import { ids, prompt } from './support/prompts.ts'

const parse = (search: string) => parseAnswers(new URLSearchParams(search))

describe('the questions', () => {
  it('cover every prompt type once, except fun and other (found by skipping the first question)', () => {
    const covered = MAKE_OPTIONS.flatMap((o) => o.types)
    assert.equal(new Set(covered).size, covered.length)
    assert.deepEqual(
      PROMPT_TYPES.filter((type) => !covered.includes(type)),
      ['fun', 'other'],
    )
  })

  it('have six answers each for the first and the third', () => {
    assert.equal(MAKE_OPTIONS.length, 6)
    assert.equal(WANT_OPTIONS.length, 6)
  })

  it('only name AIs the share form knows', () => {
    for (const option of MAKE_OPTIONS) for (const tool of option.tools) assert.ok(TOOLS.includes(tool))
  })
})

describe('answers in the address', () => {
  it('round-trip, whatever was answered', () => {
    const all: FinderAnswers[] = [{}]
    for (const make of [undefined, ...MAKE_OPTIONS.map((o) => o.id)])
      for (const ai of [undefined, ...TOOLS.filter((t) => t !== 'Any chatbot')])
        for (const want of [undefined, ...WANT_OPTIONS.map((o) => o.id)]) {
          const answers: FinderAnswers = {}
          if (make) answers.make = make
          if (ai) answers.ai = ai
          if (want) answers.want = want
          all.push(answers)
        }
    for (const answers of all) assert.deepEqual(parse(answersSearch(answers)), answers)
  })

  it('every AI has its own short name', () => {
    const searches = TOOLS.filter((t) => t !== 'Any chatbot').map((ai) => answersSearch({ ai }))
    assert.equal(new Set(searches).size, searches.length)
    assert.equal(answersSearch({ ai: 'GPT Image' }), '?ai=gpt-image')
  })

  it('nothing answered is a plain address', () => {
    assert.equal(answersSearch({}), '')
  })

  it('unknown values count as skipped', () => {
    assert.deepEqual(parse('?make=toast&ai=skynet&want=everything'), {})
    assert.deepEqual(parse('?make=IMAGE'), {})
    assert.deepEqual(parse('?make=code&ai=constructor&want=__proto__'), { make: 'code' })
    assert.deepEqual(parse('?ai=any-chatbot'), {})
  })
})

describe('what fits', () => {
  const photo = prompt({ type: 'image', tools: ['Midjourney'], image: true, stats: [10, 10, 100] })
  const film = prompt({ type: 'video', tools: ['Sora'], stats: [5, 5, 50] })
  const email = prompt({ type: 'writing', tools: ['ChatGPT'], variables: ['name'], stats: [50, 50, 500] })
  const notes = prompt({ type: 'productivity', tools: ['Any chatbot'], stats: [1, 1, 10] })
  const pitch = prompt({ type: 'business', tools: ['Claude'], sample: '# Pitch', stats: [2, 2, 20] })
  const all = [photo, film, email, notes, pitch]

  it('the first answer keeps only its kinds', () => {
    assert.deepEqual(ids(findPrompts(all, { make: 'image' }).exact), [photo.id, film.id])
    assert.deepEqual(ids(findPrompts(all, { make: 'work' }).exact), [pitch.id, notes.id])
  })

  it('no answers keeps everything, most popular first', () => {
    assert.deepEqual(ids(findPrompts(all, {}).exact), [email.id, photo.id, film.id, pitch.id, notes.id])
  })

  it('"Any chatbot" works with every chatbot and with no image AI', () => {
    assert.ok(worksWith(notes, 'Gemini'))
    assert.ok(worksWith(notes, 'Perplexity'))
    assert.ok(!worksWith(notes, 'Midjourney'))
    assert.ok(worksWith(notes, undefined))
  })

  it('a prompt for another AI is close, not exact', () => {
    const { exact, close } = findPrompts(all, { make: 'work', ai: 'Claude' })
    assert.deepEqual(ids(exact), [pitch.id, notes.id])
    assert.deepEqual(close, [])
    const image = findPrompts(all, { make: 'image', ai: 'Sora' })
    assert.deepEqual(ids(image.exact), [film.id])
    assert.deepEqual(ids(image.close), [photo.id])
  })

  it('the third answer filters on blanks and examples', () => {
    assert.deepEqual(ids(findPrompts(all, { want: 'blanks' }).exact), [email.id])
    assert.ok(!ids(findPrompts(all, { want: 'quick' }).exact).includes(email.id))
    assert.deepEqual(ids(findPrompts(all, { want: 'example' }).exact), [photo.id, pitch.id])
  })

  it('close prompts come fewest misses first', () => {
    const both = prompt({ type: 'image', tools: ['Flux'], stats: [1000, 1000, 10_000] }) // wrong AI and no blanks
    const oneMiss = prompt({ type: 'image', tools: ['Midjourney'], stats: [0, 0, 1] }) // no blanks
    const { exact, close } = findPrompts([both, oneMiss], { make: 'image', ai: 'Midjourney', want: 'blanks' })
    assert.deepEqual(exact, [])
    assert.deepEqual(ids(close), [oneMiss.id, both.id])
  })

  it('a kind nobody has shared yet falls back to everything else', () => {
    const { exact, close, others } = findPrompts(all, { make: 'sound', ai: 'ChatGPT' })
    assert.deepEqual([exact, close], [[], []])
    assert.equal(others.length, all.length)
    assert.equal(others[0]?.id, email.id) // works with ChatGPT, and the most popular that does
  })

  it('an empty site gives empty results', () => {
    assert.deepEqual(findPrompts([], { make: 'image', want: 'gem' }), { exact: [], close: [], others: [] })
  })

  it('every prompt of the kind is in exactly one group, and the input is not reordered', () => {
    const before = ids(all)
    for (const make of [undefined, ...MAKE_OPTIONS.map((o) => o.id)]) {
      for (const want of [undefined, ...WANT_OPTIONS.map((o) => o.id)]) {
        const { exact, close, others } = findPrompts(all, { make, ai: 'Claude', want })
        const found = ids([...exact, ...close, ...others])
        assert.equal(new Set(found).size, found.length)
        const kind = make ? all.filter((p) => MAKE_OPTIONS.find((o) => o.id === make)!.types.includes(p.type)) : all
        assert.equal(found.length, kind.length || all.length)
      }
    }
    assert.deepEqual(ids(all), before)
  })
})

describe('order: the same rules as the site', () => {
  it('popular is views + 3 × likes + 6 × copies, newer first on a tie', () => {
    const viewed = prompt({ stats: [0, 0, 11] }) // 11
    const liked = prompt({ stats: [5, 0, 0] }) // 15
    const copied = prompt({ stats: [0, 2, 0], publishedAt: '2026-11-02T00:00:00.000Z' }) // 12
    const copiedOlder = prompt({ stats: [0, 2, 0], publishedAt: '2026-11-01T00:00:00.000Z' }) // 12
    assert.deepEqual(ids(findPrompts([viewed, copiedOlder, liked, copied], { want: 'loved' }).exact), [liked.id, copied.id, copiedOlder.id, viewed.id])
  })

  it('a hidden gem is seldom seen and well loved; a lucky like on a new prompt does not win', () => {
    const famous = prompt({ stats: [2000, 1000, 20_000] })
    const gem = prompt({ stats: [60, 70, 400] })
    const lucky = prompt({ stats: [1, 0, 1] })
    const ignored = prompt({ stats: [0, 0, 300] })
    const order = ids(findPrompts([famous, ignored, lucky, gem], { want: 'gem' }).exact)
    assert.equal(order.indexOf(gem.id) < order.indexOf(famous.id), true)
    assert.equal(order.indexOf(lucky.id) < order.indexOf(ignored.id), true)
    // Median views are 350: gem (400) and famous are the more-seen half, so the two quiet ones lead.
    assert.deepEqual(order, [lucky.id, ignored.id, gem.id, famous.id])
  })

  it('new is newest first', () => {
    const old = prompt({ publishedAt: '2026-01-01T00:00:00.000Z', stats: [999, 999, 999] })
    const fresh = prompt({ publishedAt: '2026-11-20T00:00:00.000Z' })
    assert.deepEqual(ids(findPrompts([old, fresh], { want: 'new' }).exact), [fresh.id, old.id])
  })

  it('full ties are settled by ID, so the order never changes between visits', () => {
    const b = prompt({ id: 'BBBBBBBBBB' })
    const a = prompt({ id: 'AAAAAAAAAA' })
    for (const want of [undefined, 'gem', 'new'] as const) {
      assert.deepEqual(ids(findPrompts([b, a], { want }).exact), ['AAAAAAAAAA', 'BBBBBBBBBB'])
      assert.deepEqual(ids(findPrompts([a, b], { want }).exact), ['AAAAAAAAAA', 'BBBBBBBBBB'])
    }
  })

  it('stays fast with a large catalog (10,000 prompts)', () => {
    const many = Array.from({ length: 10_000 }, (_, i) =>
      prompt({ type: PROMPT_TYPES[i % PROMPT_TYPES.length], stats: [i % 97, i % 53, (i * 31) % 5000], tools: [TOOLS[i % TOOLS.length]!] }),
    )
    const start = performance.now()
    findPrompts(many, { make: 'image', ai: 'Flux', want: 'gem' })
    findPrompts(many, {})
    assert.ok(performance.now() - start < 1000)
  })
})

describe('the AIs on offer', () => {
  it('are the ones the site uses most for that kind, then the usual ones', () => {
    const prompts = [
      prompt({ type: 'image', tools: ['Flux', 'Ideogram'] }),
      prompt({ type: 'image', tools: ['Flux'] }),
      prompt({ type: 'writing', tools: ['Claude'] }),
    ]
    assert.deepEqual(toolOptions(prompts, 'image'), ['Flux', 'Ideogram', 'Midjourney', 'GPT Image', 'Sora'])
    assert.deepEqual(toolOptions(prompts, 'sound'), ['Suno', 'Udio', 'ElevenLabs'])
  })

  it('still offer the usual ones before the search index arrives', () => {
    assert.equal(toolOptions([], 'code').length, 5)
    assert.equal(toolOptions([], undefined).length, 5)
  })

  it('never offer "Any chatbot" or a tool the site does not know', () => {
    const prompts = Array.from({ length: 9 }, () => prompt({ type: 'writing', tools: ['Any chatbot', 'Skynet'] }))
    const options = toolOptions(prompts, 'write')
    assert.ok(!options.includes('Any chatbot') && !options.includes('Skynet'))
  })
})

describe('why a prompt is in the results', () => {
  const now = Date.parse('2026-11-29T00:00:00.000Z')
  const reasons = (p: ReturnType<typeof prompt>, answers: FinderAnswers) => matchReasons(p, answers, now)

  it('names the AI', () => {
    assert.deepEqual(reasons(prompt({ tools: ['Midjourney', 'Flux', 'Ideogram'] }), { ai: 'Flux' }), ['Works with Flux'])
    assert.deepEqual(reasons(prompt({ tools: ['Any chatbot'] }), { ai: 'Claude' }), ['Works with any chatbot'])
    assert.deepEqual(reasons(prompt({ tools: ['Midjourney', 'Flux', 'Ideogram'] }), { ai: 'Sora' }), ['Made for Midjourney and Flux'])
  })

  it('answers the third question, with the right singulars', () => {
    const of = (want: FinderAnswers['want'], input: Parameters<typeof prompt>[0]) => reasons(prompt({ tools: [], ...input }), { want })
    assert.deepEqual(of('loved', { stats: [3, 1, 9] }), ['Copied once'])
    assert.deepEqual(of('loved', { stats: [3, 1200, 9] }), ['Copied 1.2k times'])
    assert.deepEqual(of('loved', { stats: [2, 0, 9] }), ['Liked 2 times'])
    assert.deepEqual(of('loved', { stats: [0, 0, 9] }), [])
    assert.deepEqual(of('gem', { stats: [9, 14, 140] }), ['23 likes and copies from 140 views'])
    assert.deepEqual(of('gem', { stats: [1, 0, 1] }), ['1 like or copy from 1 view'])
    assert.deepEqual(of('gem', { stats: [0, 0, 0] }), ['Not opened yet'])
    assert.deepEqual(of('gem', { stats: [0, 0, 1] }), ['1 view so far'])
    assert.deepEqual(of('new', { publishedAt: '2026-11-26T00:00:00.000Z' }), ['Added 3 days ago'])
    assert.deepEqual(of('quick', {}), ['Nothing to fill in'])
    assert.deepEqual(of('blanks', { variables: ['a'] }), ['1 blank to fill in'])
    assert.deepEqual(of('blanks', { variables: ['a', 'b', 'c'] }), ['3 blanks to fill in'])
    assert.deepEqual(of('example', { image: true }), ['Shows a result'])
    assert.deepEqual(of('example', { sample: 'Hello' }), ['Shows a sample output'])
    assert.deepEqual(of('example', {}), ['No example yet'])
  })
})

describe('surprise me', () => {
  const list = Array.from({ length: 30 }, (_, i) => prompt({ id: `S${String(i).padStart(9, '0')}` }))

  it('picks among the ten best this browser has not seen', () => {
    const seen = new Set(ids(list.slice(0, 5)))
    for (const r of [0, 0.25, 0.5, 0.999999]) {
      const picked = pickSurprise(list, seen, () => r)!
      assert.ok(ids(list.slice(5, 15)).includes(picked.id))
    }
  })

  it('starts again when everything has been seen', () => {
    assert.equal(pickSurprise(list, new Set(ids(list)), () => 0)?.id, list[0]!.id)
  })

  it('has nothing to offer on an empty site', () => {
    assert.equal(pickSurprise([], new Set()), null)
  })
})
