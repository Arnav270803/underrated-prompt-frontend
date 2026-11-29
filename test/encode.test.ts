/** Making a photo small enough to upload: src/lib/encode.ts. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { AVATAR_LIMITS } from '../src/contract/limits.ts'
import { type Encoded, encodeWithin, QUALITIES } from '../src/lib/encode.ts'

const LIMITS = { target: AVATAR_LIMITS.targetBytes, max: AVATAR_LIMITS.maxBytes }

/** A browser whose files are `bytes` at full quality, and shrink with it. */
function browser(bytes: number, { webp = true }: { webp?: boolean } = {}) {
  const calls: Array<[type: string, quality: number]> = []
  const encode = async (type: string, quality: number): Promise<Encoded | null> => {
    calls.push([type, quality])
    // One that can't make WebP answers with a PNG, whatever it was asked for.
    if (type === 'image/webp' && !webp) return { size: bytes * 3, type: 'image/png' }
    return { size: Math.round(bytes * quality), type }
  }
  return { calls, encode }
}

describe('a small enough file', () => {
  it('is the best quality when that fits', async () => {
    const { calls, encode } = browser(20_000)
    assert.deepEqual(await encodeWithin(encode, LIMITS), { size: 18_000, type: 'image/webp' })
    assert.deepEqual(calls, [['image/webp', QUALITIES[0]]])
  })

  it('otherwise is made with less and less quality until it is under 50 KB, and no further', async () => {
    const { calls, encode } = browser(80_000)
    const made = await encodeWithin(encode, LIMITS)
    assert.ok(made!.size <= 50_000)
    // The quality before that was too much.
    assert.ok(80_000 * calls.at(-2)![1] > 50_000)
    assert.deepEqual(calls.map(([, quality]) => quality), QUALITIES.slice(0, calls.length))
  })

  it('is a JPEG from a browser that cannot make WebP', async () => {
    const { calls, encode } = browser(20_000, { webp: false })
    assert.deepEqual(await encodeWithin(encode, LIMITS), { size: 18_000, type: 'image/jpeg' })
    assert.deepEqual(calls.map(([type]) => type), ['image/webp', 'image/jpeg'])
    // It's asked for a JPEG from then on.
    const big = browser(90_000, { webp: false })
    assert.equal((await encodeWithin(big.encode, LIMITS))!.type, 'image/jpeg')
    assert.equal(big.calls.filter(([type]) => type === 'image/webp').length, 1)
  })

  it('may be a little over the target at the lowest quality, never over what the server takes', async () => {
    const lowest = QUALITIES.at(-1)!
    const over = await encodeWithin(browser(Math.round(55_000 / lowest)).encode, LIMITS)
    assert.ok(over!.size > LIMITS.target && over!.size <= LIMITS.max)
    assert.equal(await encodeWithin(browser(Math.round(61_000 / lowest)).encode, LIMITS), null)
  })

  it('is nothing when the browser makes nothing, or something else again', async () => {
    assert.equal(await encodeWithin(async () => null, LIMITS), null)
    assert.equal(await encodeWithin(async () => ({ size: 10, type: 'image/png' }), LIMITS), null)
  })

  it('tries the best quality first, and the target is under the limit', () => {
    assert.deepEqual(QUALITIES, [...QUALITIES].sort((a, b) => b - a))
    assert.ok(LIMITS.target <= 50_000 && LIMITS.max <= 60_000 && LIMITS.target < LIMITS.max)
  })
})
