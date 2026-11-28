/** Your taste: src/lib/taste.ts. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { PROMPT_TYPES, type PromptType } from '../src/contract/catalog.ts'
import type { Prompt } from '../src/lib/api/types.ts'
import {
  EXPLORER_CATEGORIES,
  EXPLORER_TOP_SHARE,
  habit,
  percentages,
  type PromptTraits,
  readTaste,
  ROLE_LABEL,
  type RoleCounts,
  type RoleId,
  roleOf,
  type Taste,
  type TasteSignals,
  tasteTitle,
  vibeOf,
  VIBES,
} from '../src/lib/taste.ts'
import { ids, prompt } from './support/prompts.ts'

const signals = (input: Partial<TasteSignals>): TasteSignals => ({ copied: [], used: [], saved: [], liked: [], opened: [], ...input })
const traitsOf = (prompts: Prompt[]): Map<string, PromptTraits> => new Map(prompts.map((p) => [p.id, p]))
const read = (input: Partial<TasteSignals>, prompts: Prompt[]) => readTaste(signals(input), traitsOf(prompts))

function taste(input: Partial<TasteSignals>, prompts: Prompt[]): Taste {
  const result = read(input, prompts)
  assert.ok(result, 'expected a taste')
  return result
}

describe('when there is nothing to go on', () => {
  it('no history, no taste', () => {
    assert.equal(read({}, [prompt()]), null)
  })

  it('nor with prompts nothing is known about', () => {
    assert.equal(read({ saved: ['gone000001'], copied: ['gone000002'] }, [prompt()]), null)
    assert.equal(read({ saved: ['x'] }, []), null)
  })

  it('one prompt is enough (the live site has one today)', () => {
    const only = prompt({ type: 'productivity', tools: ['Claude'] })
    const result = taste({ saved: [only.id] }, [only])
    assert.deepEqual(result.shares, [{ type: 'productivity', percent: 100 }])
    assert.equal(tasteTitle(result), 'Clockwork Collector')
    assert.equal(result.summary, 'You save for later, and you love productivity prompts.')
    assert.equal(result.prompts, 1)
  })

  it('every signal counts as history, opening a page included', () => {
    const p = prompt()
    for (const signal of ['copied', 'used', 'saved', 'liked', 'opened'] as const) assert.equal(taste({ [signal]: [p.id] }, [p]).prompts, 1)
  })

  it('a prompt counts once, whatever was done with it and however often it is listed', () => {
    const [a, b] = [prompt(), prompt()]
    assert.equal(taste({ saved: [a.id, b.id, a.id], liked: [a.id], copied: [a.id, a.id], opened: [b.id] }, [a, b]).prompts, 2)
  })
})

describe('the bars', () => {
  it('a copy or a use counts 6, a save 4, a like 2, an opened page 1', () => {
    const of = (signal: keyof TasteSignals) => {
      const [measured, other] = [prompt({ type: 'image' }), prompt({ type: 'writing' })]
      const { shares } = taste({ [signal]: [measured.id], liked: signal === 'liked' ? [measured.id, other.id] : [other.id] }, [measured, other])
      return shares.find((s) => s.type === 'image')!.percent
    }
    assert.deepEqual([of('copied'), of('used'), of('saved'), of('liked'), of('opened')], [75, 75, 67, 50, 33])
  })

  it('show the top three categories; the rest is one number', () => {
    const site = PROMPT_TYPES.map((type) => prompt({ type }))
    const result = taste({ saved: ids(site) }, site)
    assert.equal(result.shares.length, 3)
    assert.equal(result.rest, 70)
  })

  it('always make exactly 100, biggest first (2,000 random mixes)', () => {
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let run = 0; run < 2000; run++) {
      const weights = new Map<PromptType, number>()
      for (const type of PROMPT_TYPES) if (random() < 0.5) weights.set(type, 1 + Math.floor(random() * 40))
      const shares = percentages(weights)
      const total = [...weights.values()].reduce((a, b) => a + b, 0)
      assert.equal(
        shares.reduce((sum, s) => sum + s.percent, 0),
        weights.size ? 100 : 0,
      )
      assert.equal(shares.length, weights.size)
      for (let i = 1; i < shares.length; i++) assert.ok(shares[i]!.percent <= shares[i - 1]!.percent)
      for (const { type, percent } of shares) assert.ok(Math.abs(percent - (weights.get(type)! / total) * 100) < 1)
    }
  })

  it('thirds are 34, 33, 33', () => {
    const thirds = new Map<PromptType, number>([
      ['image', 1],
      ['audio', 1],
      ['fun', 1],
    ])
    assert.deepEqual(
      percentages(thirds).map((s) => s.percent),
      [34, 33, 33],
    )
  })
})

describe('the type', () => {
  const counts = (input: Partial<RoleCounts>): RoleCounts => ({ copied: input.makes ?? 0, makes: 0, saves: 0, categories: 1, top: 100, ...input })

  it('is Maker, Collector or Explorer, and nothing else', () => {
    assert.deepEqual(Object.values(ROLE_LABEL), ['Maker', 'Collector', 'Explorer'])
  })

  it('Maker when copies and uses dominate', () => {
    assert.equal(roleOf(counts({ makes: 3, saves: 1 })), 'maker')
    assert.equal(roleOf(counts({ makes: 1 })), 'maker')
    assert.equal(roleOf(counts({ makes: 2, saves: 2 })), 'maker') // a tie: using says more than keeping
  })

  it('Collector when saves dominate', () => {
    assert.equal(roleOf(counts({ makes: 1, saves: 2 })), 'collector')
    assert.equal(roleOf(counts({ saves: 1 })), 'collector')
  })

  it('Explorer with breadth across categories, whatever else dominates', () => {
    const broad = { categories: EXPLORER_CATEGORIES, top: EXPLORER_TOP_SHARE }
    assert.equal(roleOf(counts({ ...broad, makes: 9, saves: 1 })), 'explorer')
    assert.equal(roleOf(counts({ ...broad, makes: 1, saves: 9 })), 'explorer')
    assert.equal(roleOf(counts({ ...broad, categories: EXPLORER_CATEGORIES - 1, makes: 9 })), 'maker')
    assert.equal(roleOf(counts({ ...broad, top: EXPLORER_TOP_SHARE + 1, saves: 9 })), 'collector')
  })

  it('Explorer too while someone only looks and likes', () => {
    assert.equal(roleOf(counts({})), 'explorer')
  })

  it('a prompt both copied and used counts as one', () => {
    const [a, b, c] = [prompt(), prompt(), prompt()]
    assert.equal(taste({ copied: [a.id], used: [a.id], saved: [b.id, c.id] }, [a, b, c]).role, 'collector')
    assert.equal(taste({ copied: [a.id], used: [b.id], saved: [c.id] }, [a, b, c]).role, 'maker')
  })

  it('end to end: five categories evenly make an Explorer', () => {
    const site = (['image', 'writing', 'coding', 'audio', 'fun'] as const).map((type) => prompt({ type }))
    const result = taste({ copied: ids(site) }, site)
    assert.equal(result.role, 'explorer')
    assert.match(result.summary, /^You explore 5 kinds of prompts, and you love /)
  })
})

describe('the sentence', () => {
  const say = (input: Partial<RoleCounts>) => {
    const c: RoleCounts = { copied: input.makes ?? 0, makes: 0, saves: 0, categories: 1, top: 100, ...input }
    return habit(roleOf(c), c)
  }

  it('reads like the design: "You copy more than you save, and you love …"', () => {
    const coast = prompt({ type: 'image', tags: ['travel', 'golden-hour', 'portrait'] })
    const hills = prompt({ type: 'image', tags: ['travel', 'portrait'] })
    const email = prompt({ type: 'writing', tags: ['travel'] })
    const result = taste({ copied: [coast.id, hills.id], saved: [email.id] }, [coast, hills, email])
    assert.equal(tasteTitle(result), 'Golden-hour Maker')
    assert.equal(result.summary, 'You copy more than you save, and you love travel, portrait and golden hour prompts.')
    assert.deepEqual(result.tags, ['travel', 'portrait', 'golden-hour'])
  })

  it('has a line for each case', () => {
    assert.equal(say({ makes: 5, saves: 2 }), 'You copy more than you save')
    assert.equal(say({ makes: 5 }), 'You copy without hesitating')
    assert.equal(say({ makes: 2, saves: 2 }), 'You copy as much as you save')
    assert.equal(say({ makes: 5, copied: 3, saves: 2 }), 'You use more than you save')
    assert.equal(say({ makes: 5, copied: 0 }), 'You put prompts straight to work')
    assert.equal(say({ makes: 1, saves: 5 }), 'You save more than you copy')
    assert.equal(say({ makes: 2, copied: 1, saves: 5 }), 'You save more than you use')
    assert.equal(say({ saves: 5 }), 'You save for later')
    assert.equal(say({ categories: 6, top: 30, makes: 4 }), 'You explore 6 kinds of prompts')
    assert.equal(say({}), 'You look before you pick')
  })

  it('never contradicts the numbers', () => {
    for (let copied = 0; copied <= 4; copied++)
      for (let usedOnly = 0; usedOnly <= 4; usedOnly++)
        for (let saves = 0; saves <= 4; saves++) {
          const line = say({ copied, makes: copied + usedOnly, saves })
          const said = /^You (copy|use|save) (?:more than|(as much as)) you (copy|use|save)$/.exec(line)
          if (!said) continue
          const count: Record<string, number> = { copy: copied, use: copied + usedOnly, save: saves }
          const [, first, equal, second] = said as unknown as [string, string, string | undefined, string]
          if (equal) assert.equal(count[first], count[second], line)
          else assert.ok(count[first]! > count[second]!, `${line}: ${JSON.stringify(count)}`)
        }
  })

  it('names the categories when nothing is tagged, and never "other"', () => {
    const of = (types: PromptType[]) => {
      const site = types.map((type) => prompt({ type }))
      return taste({ copied: ids(site) }, site).summary
    }
    assert.match(of(['audio', 'audio', 'fun']), /you love audio and fun prompts\.$/)
    assert.match(of(['other', 'other', 'other']), /you love all kinds of prompts\.$/)
  })
})

describe('the top tool and tags', () => {
  it('are the ones that weigh most', () => {
    const a = prompt({ tools: ['Midjourney', 'Flux'], tags: ['travel'] })
    const b = prompt({ tools: ['Flux'], tags: ['food'] })
    assert.equal(taste({ copied: [a.id], saved: [b.id] }, [a, b]).tool, 'Flux')
    assert.equal(taste({ copied: [a.id], opened: [b.id] }, [a, b]).tags[0], 'travel')
  })

  it('listed twice on one prompt count once', () => {
    const site = [prompt({ tags: ['a1', 'a1', 'a1'], tools: ['Veo', 'Veo', 'Veo'] }), prompt({ tags: ['b2'], tools: ['Sora'] }), prompt({ tags: ['b2'], tools: ['Sora'] })]
    const result = taste({ saved: ids(site) }, site)
    assert.equal(result.tags[0], 'b2')
    assert.equal(result.tool, 'Sora')
  })

  it('no tools, no tool', () => {
    const p = prompt({ tools: [] })
    assert.equal(taste({ saved: [p.id] }, [p]).tool, null)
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

  it('falls back to the category', () => {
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

describe('deterministic', () => {
  it('the same history always gives the same taste, whatever order things are stored in', () => {
    const site = Array.from({ length: 40 }, (_, i) => prompt({ type: PROMPT_TYPES[i % 10], tags: [`t${i % 7}`, `u${i % 5}`], tools: [i % 2 ? 'Flux' : 'Veo'] }))
    const mine = signals({ saved: ids(site.slice(0, 20)), copied: ids(site.slice(10, 25)), liked: ids(site.slice(5, 30)), opened: ids(site) })
    const shuffled = signals({ saved: [...mine.saved].reverse(), copied: [...mine.copied].reverse(), liked: [...mine.liked].reverse(), opened: [...mine.opened].reverse() })
    assert.deepEqual(readTaste(mine, traitsOf(site)), readTaste(shuffled, traitsOf([...site].reverse())))
  })

  it('every role can be reached', () => {
    const roles = new Set<RoleId>()
    for (const [copied, saved, types] of [
      [3, 1, 1],
      [1, 3, 1],
      [5, 0, 5],
    ] as const) {
      const site = Array.from({ length: copied + saved }, (_, i) => prompt({ type: PROMPT_TYPES[i % types] }))
      roles.add(taste({ copied: ids(site.slice(0, copied)), saved: ids(site.slice(copied)) }, site).role)
    }
    assert.deepEqual([...roles].sort(), ['collector', 'explorer', 'maker'])
  })

  it('stays fast with thousands of prompts', () => {
    const site = Array.from({ length: 10_000 }, (_, i) => prompt({ type: PROMPT_TYPES[i % 10], tags: [`t${i % 90}`] }))
    const start = performance.now()
    read({ saved: ids(site), copied: ids(site), liked: ids(site), opened: ids(site) }, site)
    assert.ok(performance.now() - start < 1000)
  })
})
