/** Cutting the square out of a photo: src/lib/crop.ts. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { clampCrop, type Crop, MAX_ZOOM, moveCrop, type Size, widestCrop, zoomCrop, zoomOf } from '../src/lib/crop.ts'
import { seeded } from '../src/lib/seeded.ts'

const PICTURES: Size[] = [
  { width: 4000, height: 3000 },
  { width: 1080, height: 1920 },
  { width: 800, height: 800 },
  { width: 5000, height: 300 },
  { width: 40, height: 30 },
  { width: 1, height: 1 },
]
const EPSILON = 1e-6

function assertInside({ x, y, side }: Crop, { width, height }: Size) {
  assert.ok(x >= -EPSILON && y >= -EPSILON && x + side <= width + EPSILON && y + side <= height + EPSILON, `${x} ${y} ${side} in ${width} x ${height}`)
  const widest = Math.min(width, height)
  assert.ok(side <= widest + EPSILON && side >= widest / MAX_ZOOM - EPSILON, `${side} of ${widest}`)
}

describe('the crop', () => {
  it('starts as the largest square, from the middle', () => {
    assert.deepEqual(widestCrop({ width: 4000, height: 3000 }), { x: 500, y: 0, side: 3000 })
    assert.deepEqual(widestCrop({ width: 1080, height: 1920 }), { x: 0, y: 420, side: 1080 })
    for (const image of PICTURES) {
      assertInside(widestCrop(image), image)
      assert.equal(zoomOf(widestCrop(image), image), 1)
    }
  })

  it('moves with the picture, and stops at its edges', () => {
    const image = { width: 4000, height: 3000 }
    const start = zoomCrop(widestCrop(image), 2, image)
    assert.deepEqual(moveCrop(start, 10, -20, image), { ...start, x: start.x + 10, y: start.y - 20 })
    assert.deepEqual(moveCrop(start, -99_999, 99_999, image), { x: 0, y: 3000 - start.side, side: start.side })
    // Fully zoomed out, a wide picture only moves sideways.
    assert.equal(moveCrop(widestCrop(image), 100, 100, image).y, 0)
  })

  it('zooms around the point it is told to: what is there stays there', () => {
    const image = { width: 4000, height: 3000 }
    const start = zoomCrop(widestCrop(image), 1.5, image)
    for (const at of [
      { x: 0.5, y: 0.5 },
      { x: 0.2, y: 0.8 },
      { x: 1, y: 0 },
    ]) {
      const closer = zoomCrop(start, 3, image, at)
      assert.ok(Math.abs(zoomOf(closer, image) - 3) < EPSILON)
      assert.ok(Math.abs(start.x + start.side * at.x - (closer.x + closer.side * at.x)) < EPSILON)
      assert.ok(Math.abs(start.y + start.side * at.y - (closer.y + closer.side * at.y)) < EPSILON)
    }
    // In and out again is where it was.
    const back = zoomCrop(zoomCrop(start, 4, image), 1.5, image)
    assert.ok(Math.abs(back.x - start.x) < EPSILON && Math.abs(back.side - start.side) < EPSILON)
  })

  it('zooms no closer than the limit, and no wider than the picture', () => {
    for (const image of PICTURES) {
      assert.ok(Math.abs(zoomOf(zoomCrop(widestCrop(image), 1000, image), image) - MAX_ZOOM) < EPSILON)
      assert.equal(zoomOf(zoomCrop(widestCrop(image), 0, image), image), 1)
      assert.equal(zoomOf(zoomCrop(widestCrop(image), -5, image), image), 1)
    }
  })

  it('whatever is done to it, it stays a square inside the picture', () => {
    const random = seeded('crops')
    for (const image of PICTURES) {
      let crop = widestCrop(image)
      for (let i = 0; i < 400; i++) {
        crop =
          random() < 0.5
            ? moveCrop(crop, (random() - 0.5) * image.width * 3, (random() - 0.5) * image.height * 3, image)
            : zoomCrop(crop, random() * 9, image, { x: random() * 1.4 - 0.2, y: random() * 1.4 - 0.2 })
        assertInside(crop, image)
      }
    }
    assertInside(clampCrop({ x: -50, y: 9999, side: 1e9 }, PICTURES[0]!), PICTURES[0]!)
    assertInside(clampCrop({ x: 10, y: 10, side: 0 }, PICTURES[0]!), PICTURES[0]!)
  })
})
