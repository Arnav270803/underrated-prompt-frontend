/** Your taste: src/lib/taste.ts. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { PROMPT_TYPES, type PromptType } from '../src/contract/catalog.ts'
import { habit, percentages, promptsNeeded, readTaste, type RoleId, roleOf, type Taste, type TasteSignals, tasteTitle, vibeOf, VIBES } from '../src/lib/taste.ts'
import { ids, prompt } from './support/prompts.ts'

const signals = (input: Partial<TasteSignals>): TasteSignals => ({ saved: [], liked: [], copied: [], ...input })

function ready(result: ReturnType<typeof readTaste>): Taste {
  assert.ok(result.ready, 'expected a taste')
  return result.taste
}

describe('when it shows', () => {
  const site = Array.from({ length: 5 }, () => prompt())

  it('needs three prompts, or all of them on a smaller site', () => {
    assert.equal(promptsNeeded(5000), 3)
    assert.equal(promptsNeeded(2), 2)
    assert.equal(promptsNeeded(1), 1)
    assert.equal(promptsNeeded(0), 1)
  })

  it('counts a prompt once, whatever was done with it', () => {
    const [a, b] = site.map((p) => p.id) as [string, string]
    assert.deepEqual(readTaste(signals({ saved: [a, b], liked: [a], copied: [a, a, b] }), site), { ready: false, have: 2, need: 3 })
  })

  it('ignores prompts that are no longer on the site', () => {
    assert.deepEqual(readTaste(signals({ saved: ['gone000001', 'gone000002', site[0]!.id] }), site), { ready: false, have: 1, need: 3 })
  })

  it('shows at three, across the three lists', () => {
    const [a, b, c] = ids(site) as [string, string, string]
    assert.equal(ready(readTaste(signals({ saved: [a], liked: [b], copied: [c] }), site)).prompts, 3)
  })

  it('works on a site with a single prompt (the live site today)', () => {
    const only = prompt({ type: 'productivity', tags: [] })
    const taste = ready(readTaste(signals({ saved: [only.id] }), [only]))
    assert.deepEqual(taste.shares, [{ type: 'productivity', percent: 100 }])
    assert.equal(tasteTitle(taste), 'Clockwork Collector')
    assert.equal(taste.summary, 'You save for later, and you love productivity prompts.')
  })

  it('has nothing to say on an empty site', () => {
    assert.deepEqual(readTaste(signals({ saved: ['x'] }), []), { ready: false, have: 0, need: 1 })
  })
})

describe('the bars', () => {
  it('a copy counts 3, a save 2, a like 1', () => {
    const image = prompt({ type: 'image' })
    const writing = prompt({ type: 'writing' })
    const coding = prompt({ type: 'coding' })
    const taste = ready(readTaste(signals({ copied: [image.id], saved: [writing.id], liked: [coding.id] }), [image, writing, coding]))
    assert.deepEqual(taste.shares, [
      { type: 'image', percent: 50 },
      { type: 'writing', percent: 33 },
      { type: 'coding', percent: 17 },
    ])
    assert.equal(taste.rest, 0)
  })

  it('always make exactly 100, biggest first (2,000 random mixes)', () => {
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let run = 0; run < 2000; run++) {
      const weights = new Map<PromptType, number>()
      for (const type of PROMPT_TYPES) if (random() < 0.5) weights.set(type, 1 + Math.floor(random() * 40))
      const shares = percentages(weights)
      if (!weights.size) {
        assert.deepEqual(shares, [])
        continue
      }
      assert.equal(
        shares.reduce((sum, s) => sum + s.percent, 0),
        100,
      )
      assert.equal(shares.length, weights.size)
      for (let i = 1; i < shares.length; i++) assert.ok(shares[i]!.percent <= shares[i - 1]!.percent)
      for (const { type, percent } of shares) {
        const exact = (weights.get(type)! / [...weights.values()].reduce((a, b) => a + b)) * 100
        assert.ok(Math.abs(percent - exact) < 1)
      }
    }
  })

  it('thirds are 34, 33, 33', () => {
    assert.deepEqual(
      percentages(
        new Map<PromptType, number>([
          ['image', 1],
          ['audio', 1],
          ['fun', 1],
        ]),
      ).map((s) => s.percent),
      [34, 33, 33],
    )
  })

  it('show the top three; the rest is one number', () => {
    const site = PROMPT_TYPES.map((type) => prompt({ type }))
    const taste = ready(readTaste(signals({ saved: ids(site) }), site))
    assert.equal(taste.shares.length, 3)
    assert.equal(taste.rest, 70)
  })
})

describe('the role', () => {
  it('is what you do most; a tie explores', () => {
    const cases: Array<[number, number, number, RoleId]> = [
      [3, 1, 0, 'maker'],
      [0, 5, 4, 'collector'],
      [1, 1, 2, 'fan'],
      [2, 2, 1, 'explorer'],
      [1, 1, 1, 'explorer'],
    ]
    for (const [copied, saved, liked, role] of cases) assert.equal(roleOf(copied, saved, liked), role)
  })

  it('is told against what you do next most', () => {
    const say = (copied: number, saved: number, liked: number) => habit(roleOf(copied, saved, liked), copied, saved, liked)
    assert.equal(say(5, 2, 1), 'You copy more than you save')
    assert.equal(say(5, 1, 2), 'You copy more than you like')
    assert.equal(say(5, 0, 0), 'You copy without hesitating')
    assert.equal(say(1, 5, 0), 'You save more than you copy')
    assert.equal(say(0, 5, 2), 'You save more than you like')
    assert.equal(say(0, 5, 0), 'You save for later')
    assert.equal(say(1, 0, 5), 'You like more than you copy')
    assert.equal(say(0, 1, 5), 'You like more than you save')
    assert.equal(say(0, 0, 5), 'You know what you like')
    assert.equal(say(2, 2, 1), 'You copy as much as you save')
    assert.equal(say(2, 1, 2), 'You copy as much as you like')
    assert.equal(say(1, 2, 2), 'You save as much as you like')
    assert.equal(say(2, 2, 2), 'You copy, save and like in equal measure')
  })

  it('never contradicts the numbers (every mix up to 4 of each)', () => {
    for (let c = 0; c <= 4; c++)
      for (let s = 0; s <= 4; s++)
        for (let l = 0; l <= 4; l++) {
          if (c + s + l === 0) continue
          const counts: Record<string, number> = { copy: c, save: s, like: l }
          const said = /^You (copy|save|like) (?:more than|(as much as)) you (copy|save|like)$/.exec(habit(roleOf(c, s, l), c, s, l))
          if (!said) continue
          const [, first, equal, second] = said as unknown as [string, string, string | undefined, string]
          if (equal) assert.equal(counts[first], counts[second], `${c}/${s}/${l}`)
          else assert.ok(counts[first]! > counts[second]!, `${c}/${s}/${l}: ${said[0]}`)
        }
  })
})

describe('the vibe', () => {
  const vibe = (types: Array<[PromptType, number]>, tags: Array<[string, number]>) => vibeOf(new Map(types), new Map(tags))

  it('follows the tags', () => {
    assert.equal(vibe([['image', 6]], [['travel', 6], ['portrait', 4]]), 'Golden-hour')
    assert.equal(vibe([['image', 6]], [['neon', 6], ['character', 2]]), 'Neon')
    assert.equal(vibe([['coding', 3]], [['python', 3]]), 'Midnight')
  })

  it('reads the parts of a tag it does not know', () => {
    assert.equal(vibe([['writing', 2]], [['travel-photo-essay', 9]]), 'Golden-hour')
  })

  it('falls back to the type', () => {
    for (const type of PROMPT_TYPES) assert.ok(vibe([[type, 3]], [['zzz', 3]]).length > 2, type)
    assert.equal(vibe([['audio', 3]], []), 'Vinyl')
    assert.equal(vibe([], []), 'Free-range')
  })

  it('every word belongs to one vibe, in the form tags take', () => {
    const words = VIBES.flatMap((v) => v.words)
    assert.deepEqual(
      words.filter((word, i) => words.indexOf(word) !== i),
      [],
    )
    for (const word of words) assert.match(word, /^[a-z0-9][a-z0-9-]{1,23}$/)
  })
})

describe('the sentence', () => {
  it('reads like the design: "You copy more than you save, and you love …"', () => {
    const coast = prompt({ type: 'image', tags: ['travel', 'golden-hour', 'portrait'] })
    const hills = prompt({ type: 'image', tags: ['travel', 'portrait'] })
    const email = prompt({ type: 'writing', tags: ['travel'] })
    const taste = ready(readTaste(signals({ copied: [coast.id, hills.id], saved: [email.id] }), [coast, hills, email]))
    assert.equal(tasteTitle(taste), 'Golden-hour Maker')
    assert.equal(taste.summary, 'You copy more than you save, and you love travel, portrait and golden hour prompts.')
    assert.deepEqual(taste.tags, ['travel', 'portrait', 'golden-hour'])
  })

  it('names the types when nothing is tagged, and never "other"', () => {
    const of = (types: PromptType[]) => {
      const site = types.map((type) => prompt({ type }))
      return ready(readTaste(signals({ copied: ids(site) }), site)).summary
    }
    assert.match(of(['audio', 'audio', 'fun']), /you love audio and fun prompts\.$/)
    assert.match(of(['other', 'other', 'other']), /you love all kinds of prompts\.$/)
  })

  it('a tag listed twice on one prompt counts once', () => {
    const site = [prompt({ tags: ['a1', 'a1', 'a1'] }), prompt({ tags: ['b2'] }), prompt({ tags: ['b2'] })]
    assert.equal(ready(readTaste(signals({ saved: ids(site) }), site)).tags[0], 'b2')
  })
})

describe('steady', () => {
  it('the same lists always give the same taste, whatever order the index is in', () => {
    const site = Array.from({ length: 40 }, (_, i) => prompt({ type: PROMPT_TYPES[i % 10], tags: [`t${i % 7}`, `u${i % 5}`] }))
    const mine = signals({ saved: ids(site.slice(0, 20)), copied: ids(site.slice(10, 25)), liked: ids(site.slice(5, 30)) })
    assert.deepEqual(readTaste(mine, site), readTaste(mine, [...site].reverse()))
  })

  it('stays fast with thousands of prompts', () => {
    const site = Array.from({ length: 10_000 }, (_, i) => prompt({ type: PROMPT_TYPES[i % 10], tags: [`t${i % 90}`] }))
    const start = performance.now()
    readTaste(signals({ saved: ids(site), copied: ids(site), liked: ids(site) }), site)
    assert.ok(performance.now() - start < 1000)
  })
})
