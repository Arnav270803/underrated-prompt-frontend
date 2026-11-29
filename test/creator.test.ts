/** What a creator's pass shows: src/lib/creator.ts (the rules themselves are tested in the backend). */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { BADGE_IDS, MAX_BADGES } from '../src/contract/creator.ts'
import { freshestTotals, summarize } from '../src/lib/creator.ts'
import { prompt } from './support/prompts.ts'

describe('a pass', () => {
  it('sums up the prompts beside it', () => {
    const { totals, makes, badges } = summarize([
      prompt({ type: 'image', stats: [4, 2, 30], variables: ['subject'], image: true }),
      prompt({ type: 'image', stats: [1, 0, 12], variables: ['subject'], sample: 'Output' }),
      prompt({ type: 'fun', stats: [0, 3, 60], variables: ['topic'], sample: 'Output' }),
    ])
    assert.deepEqual(totals, { prompts: 3, likes: 5, copies: 5, impressions: 1020, used: 102 })
    assert.deepEqual(makes, [
      { type: 'image', percent: 67 },
      { type: 'fun', percent: 33 },
    ])
    assert.deepEqual(badges, ['crowd-favorite', 'fill-in-maker', 'show-and-tell'])
  })

  it('a prompt shows a result when it has a sample output or a result image, not just a starting image', () => {
    const shown = (...prompts: Parameters<typeof prompt>[0][]) => summarize(prompts.map(prompt)).badges.includes('show-and-tell')
    assert.equal(shown({ image: true }, { sample: 'x' }, { image: true }), true)
    assert.equal(shown({ image: true }, { sample: '   ' }, { image: true }), false)
    const input = prompt()
    input.images = [{ url: '/x.webp', width: 1, height: 1, role: 'input', alt: '' }]
    assert.equal(summarize([input, prompt({ image: true }), prompt({ image: true })]).badges.includes('show-and-tell'), false)
  })

  it("somebody else's work adds to the totals, and to nothing else", () => {
    const own = prompt({ type: 'image', stats: [1, 1, 10] })
    const posted = Array.from({ length: 9 }, () => ({ ...prompt({ type: 'fun', variables: ['x'], image: true, stats: [2, 0, 50] }), credit: { authors: [{ name: 'ann' }] } }))
    const pass = summarize([own, ...posted])
    assert.deepEqual(pass.totals, { prompts: 10, likes: 19, copies: 1, impressions: 4600, used: 460 })
    assert.deepEqual([pass.makes, pass.badges], [[{ type: 'image', percent: 100 }], []])
  })

  it('with nothing approved is empty', () => {
    assert.deepEqual(summarize([]), { totals: { prompts: 0, likes: 0, copies: 0, impressions: 0, used: 0 }, makes: [], badges: [] })
  })

  it('never has more badges than it has room for', () => {
    const everything = Array.from({ length: 6 }, (_, i) =>
      prompt({ type: i < 4 ? 'image' : i === 4 ? 'fun' : 'writing', variables: ['x'], image: true, stats: i ? [0, 0, 50] : [9, 9, 4] }),
    )
    assert.equal(summarize(everything).badges.length, MAX_BADGES)
    assert.ok(BADGE_IDS.length > MAX_BADGES)
  })
})

describe('totals', () => {
  const file = { prompts: 3, likes: 10, copies: 4, impressions: 900, used: 60 }

  it('are never behind the cards: the file is an hour old at worst, the counters a minute', () => {
    assert.deepEqual(freshestTotals(file, { prompts: 3, likes: 12, copies: 4, impressions: 950, used: 61 }), {
      prompts: 3,
      likes: 12,
      copies: 4,
      impressions: 950,
      used: 61,
    })
  })

  it("are the file's when the counters could not be loaded", () => {
    assert.deepEqual(freshestTotals(file, { prompts: 3, likes: 0, copies: 0, impressions: 0, used: 0 }), file)
  })

  it('count the prompts that are there', () => {
    assert.equal(freshestTotals({ ...file, prompts: 4 }, { ...file, prompts: 3 }).prompts, 3)
  })
})
