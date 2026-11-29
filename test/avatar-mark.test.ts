/** The mark a creator has until they choose a photo: src/lib/avatar-mark.ts. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { avatarMark, CELL, type MarkPiece, PALETTES, PIECES, type PieceId, spin, TURNS } from '../src/lib/avatar-mark.ts'
import { contrast, parseHex } from './support/contrast.ts'

const HANDLES = Array.from({ length: 4000 }, (_, i) => `maker.${i.toString(36)}`)

/** Where a piece is (its cell, going round from the top left), how far it is turned there, and whether it's mirrored. */
function read({ path, transform }: MarkPiece) {
  const [, x, y] = /^translate\((\S+) (\S+)\)/.exec(transform)!.map(Number)
  const turn = Number(/rotate\((\d+)/.exec(transform)?.[1] ?? 0)
  const right = x! > 10
  const bottom = y! > 10
  const cell = right ? (bottom ? 2 : 1) : bottom ? 3 : 0
  const piece = (Object.keys(PIECES) as PieceId[]).find((id) => PIECES[id] === path)!
  return { x: x!, y: y!, piece, cell, turn: (turn - cell * 90 + 360) % 360, mirrored: transform.includes('scale(-1 1)') }
}

describe('a mark', () => {
  it('comes from the handle alone: always the same, whatever its letter case', () => {
    for (const handle of HANDLES.slice(0, 200)) assert.deepEqual(avatarMark(handle), avatarMark(handle.toUpperCase()))
  })

  it('tells creators apart', () => {
    const marks = new Set(HANDLES.slice(0, 1000).map((handle) => JSON.stringify(avatarMark(handle))))
    assert.ok(marks.size > 900, `${marks.size} different marks for 1,000 handles`)
    // Neighbours too.
    assert.notDeepEqual(avatarMark('kai'), avatarMark('kaia'))
    assert.notDeepEqual(avatarMark('kai.1'), avatarMark('kai.2'))
  })

  it('has four pieces, one in each quarter, inside the tile', () => {
    for (const handle of HANDLES.slice(0, 500)) {
      const { pieces, turn, scale } = avatarMark(handle)
      assert.deepEqual(pieces.map((p) => read(p).cell).sort(), [0, 1, 2, 3])
      for (const piece of pieces) {
        const { x, y } = read(piece)
        // How far the corners of its cell are from the centre, sideways or up and down, once the mark is turned.
        const corners = [x - 20, x + CELL - 20].flatMap((dx) => [y - 20, y + CELL - 20].map((dy) => [Math.abs(dx), Math.abs(dy)] as const))
        const reach = Math.max(...corners.map(([dx, dy]) => (turn ? (dx + dy) / Math.SQRT2 : Math.max(dx, dy))))
        assert.ok(reach * scale <= 20, `${handle} reaches ${reach * scale}`)
      }
    }
  })

  it('is drawn from pieces that stay in their cell', () => {
    for (const [id, path] of Object.entries(PIECES)) {
      // Where each step ends (an arc's radii and flags aren't places).
      const places = path.replace(/A[\d.]+ [\d.]+ 0 [01] [01] /g, 'L').match(/[\d.]+/g)!.map(Number)
      assert.ok(places.every((value) => value >= 0 && value <= CELL + 0.011), `${id}: ${places}`)
      assert.match(path, /^M[\d.MLHVAZ ]+Z$/, id)
    }
  })

  it('is warm, and stands out from its tile', () => {
    for (const palette of PALETTES) {
      const [tile, main, second] = palette.map(parseHex)
      for (const [r, g, b] of [tile!, main!, second!]) assert.ok(r >= g && g >= b && r > b, palette.join())
      for (const color of [main!, second!]) assert.ok(contrast(color, tile!) >= 4.5, palette.join())
      assert.notDeepEqual(main, second)
    }
  })

  it('shows both its colours', () => {
    for (const handle of HANDLES.slice(0, 500)) {
      const seconds = avatarMark(handle).pieces.filter((p) => p.second).length
      assert.ok(seconds === 1 || seconds === 2, `${handle}: ${seconds}`)
    }
  })
})

/**
 * Four bent arms going the same way round make a hooked cross. Where pieces go round the centre, the ones with arms may
 * only point straight at it or straight away from it (the other way round is the same thing seen in a mirror, so there
 * is no hook); a mirror image has no way round at all.
 */
describe('never a hooked cross', () => {
  it('brackets, rings, cups and stems are only ever turned so that they have no hook', () => {
    assert.deepEqual(TURNS.bracket, [0, 180])
    assert.deepEqual(TURNS.bowl, [0, 180])
    assert.deepEqual(TURNS.cup, [0, 180])
    assert.deepEqual(TURNS.stems, [0])
  })

  it('for any handle, every piece that goes round is in one of its allowed turns', () => {
    let round = 0
    for (const handle of HANDLES) {
      const pieces = avatarMark(handle).pieces.map(read)
      if (pieces.some((p) => p.mirrored)) continue
      round += 1
      for (const { piece, turn } of pieces) assert.ok(TURNS[piece].includes(turn), `${handle}: ${piece} turned ${turn}`)
    }
    assert.ok(round > HANDLES.length / 2)
  })

  it('a mirror image really is one', () => {
    let mirrored = 0
    for (const handle of HANDLES) {
      const mark = avatarMark(handle)
      const pieces = mark.pieces.map(read)
      if (!pieces.some((p) => p.mirrored)) continue
      mirrored += 1
      assert.equal(mark.turn, 0)
      for (const [left, right] of [
        [0, 1],
        [3, 2],
      ] as const) {
        const [a, b] = [pieces.find((p) => p.cell === left)!, pieces.find((p) => p.cell === right)!]
        assert.equal(a.piece, b.piece)
        assert.ok(!a.mirrored && b.mirrored)
        // The same turn in both cells, before the mirror.
        assert.equal((a.turn + a.cell * 90) % 360, (b.turn + b.cell * 90) % 360)
      }
    }
    assert.ok(mirrored > 100)
  })

  it('the badges follow the same rule', async () => {
    const { readFileSync } = await import('node:fs')
    const source = readFileSync(new URL('../src/lib/badges.ts', import.meta.url), 'utf8')
    const signs = [...source.matchAll(/spin\('(\w+)', (\d+)/g)]
    assert.equal(signs.length, 6)
    for (const [, piece, turn] of signs) assert.ok(TURNS[piece as PieceId].includes(Number(turn)), `${piece} ${turn}`)
    assert.equal(new Set(signs.map(([, piece, turn]) => `${piece} ${turn}`)).size, 6)
  })
})

describe('spin', () => {
  it('puts one piece all the way round, at most one of them in the second colour', () => {
    assert.deepEqual(spin('petal', 0, 1).map((p) => p.second), [false, true, false, false])
    assert.deepEqual(spin('petal', 0).map((p) => p.second), [false, false, false, false])
    assert.deepEqual(spin('tab', 90).map((p) => read(p).turn), [90, 90, 90, 90])
  })
})
