/** The geometry behind the taste picture: src/lib/taste-art.ts. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { layoutBowls, layoutSticks, seeded } from '../src/lib/taste-art.ts'

const BOXES = [
  [206, 206],
  [920, 560],
  [920, 780],
  [300, 120],
  [120, 300],
] as const
const MIXES = [[100], [58, 22, 20], [34, 33, 33], [71, 18, 4], [55, 45], [98, 1, 1], [50, 50], [90, 5, 5], [1, 1, 1], [40, 30, 30]]

describe('bowls', () => {
  for (const mix of MIXES) {
    it(`${mix.join(' / ')}: inside the box, apart from each other, as big as their share`, () => {
      for (const [width, height] of BOXES) {
        for (let seed = 0; seed < 12; seed++) {
          const bowls = layoutBowls(mix, width, height, seeded(`seed ${seed}`))
          assert.equal(bowls.length, mix.length)
          for (const [i, a] of bowls.entries()) {
            assert.ok(a.x - a.r >= -1e-6 && a.x + a.r <= width + 1e-6 && a.y - a.r >= -1e-6 && a.y + a.r <= height + 1e-6)
            assert.ok(Math.abs((a.r / bowls[0]!.r) ** 2 - mix[i]! / mix[0]!) < 1e-6)
            for (const b of bowls.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r - 1e-6)
          }
        }
      }
    })
  }

  it('fill the box: the arrangement touches nearly the whole of one side, or the biggest bowl is as big as it gets', () => {
    for (const mix of MIXES) {
      for (const [width, height] of BOXES) {
        const bowls = layoutBowls(mix, width, height, seeded('x'))
        const wide = Math.max(...bowls.map((b) => b.x + b.r)) - Math.min(...bowls.map((b) => b.x - b.r))
        const tall = Math.max(...bowls.map((b) => b.y + b.r)) - Math.min(...bowls.map((b) => b.y - b.r))
        const capped = Math.max(...bowls.map((b) => b.r)) >= Math.min(width, height) * 0.37 - 1e-6
        assert.ok(capped || wide >= width * 0.87 || tall >= height * 0.87)
      }
    }
  })

  it('no shares, no bowls', () => {
    assert.deepEqual(layoutBowls([], 100, 100, seeded('x')), [])
  })
})

describe('sticks', () => {
  it('never lie on a bowl or on each other', () => {
    for (const [width, height] of BOXES) {
      for (let seed = 0; seed < 40; seed++) {
        const random = seeded(`stick ${seed}`)
        const bowls = layoutBowls([50, 30, 20], width, height, random)
        const sticks = layoutSticks(3, bowls, width, height, random)
        assert.ok(sticks.length <= 3)
        for (const [i, s] of sticks.entries()) {
          for (const b of bowls) assert.ok(Math.hypot(b.x - s.x, b.y - s.y) > b.r + s.length / 2)
          for (const other of sticks.slice(i + 1)) assert.ok(Math.hypot(other.x - s.x, other.y - s.y) > s.length / 2)
        }
      }
    }
  })
})

describe('the same taste makes the same picture', () => {
  it('seeded numbers repeat for the same text and differ for another', () => {
    const take = (text: string) => Array.from({ length: 20 }, seeded(text))
    assert.deepEqual(take('Golden-hour Maker'), take('Golden-hour Maker'))
    assert.notDeepEqual(take('Golden-hour Maker'), take('Golden-hour Fan'))
    for (const n of take('anything')) assert.ok(n >= 0 && n < 1)
  })

  it('layouts repeat', () => {
    const layout = () => {
      const random = seeded('Neon Collector')
      const bowls = layoutBowls([60, 25, 15], 400, 300, random)
      return { bowls, sticks: layoutSticks(2, bowls, 400, 300, random) }
    }
    assert.deepEqual(layout(), layout())
  })
})
