/**
 * The mark a creator has until they choose a picture: four pieces cut like the "uP" of the logo (the same heavy
 * stroke, the u's bowl, the P's round shoulder, tops cut on its rising diagonal), turned around a centre, in warm
 * colours on a dark tile. Made from the handle alone, so it's the same everywhere and needs no request.
 *
 * Pure geometry on the logo's 40 × 40 grid (tested by test/avatar-mark.test.ts). Avatar.tsx draws it.
 */
import { seeded } from './seeded.ts'

const SIZE = 40
/** A piece's cell, the space between two cells, and the logo's stroke. */
export const CELL = 13.4
const GAP = 2.2
const STROKE = 4.84
/** How much the top of the logo's u rises across its stem. */
const RISE = 3.61

const n = (value: number) => Number(value.toFixed(2))
const c = CELL
const s = STROKE
const half = CELL / 2

/** Every piece stays in a CELL × CELL box from 0 0. Its bottom right corner is the one at the centre of the mark. */
export const PIECES = {
  /** The u: a low stem cut on the diagonal, a bowl, a tall stem. */
  cup: `M0 ${n(RISE + 1.6)}L${s} 1.6V${half}A${n(half - s)} ${n(half - s)} 0 0 0 ${n(c - s)} ${half}V0H${c}V${half}A${half} ${half} 0 0 1 0 ${half}Z`,
  /** The P: a stem, and a round shoulder with its counter. */
  shoulder: `M0 0H8A5.4 5.4 0 0 1 8 10.8H4.4V${c}H0ZM4.4 3.8V7H8A1.6 1.6 0 0 0 8 3.8Z`,
  /** A quarter of a ring, around the centre. */
  bowl: `M0 ${c}A${c} ${c} 0 0 1 ${c} 0V${s}A${n(c - s)} ${n(c - s)} 0 0 0 ${s} ${c}Z`,
  /** A quarter of a disc, around the centre. */
  wedge: `M${c} ${c}H0A${c} ${c} 0 0 1 ${c} 0Z`,
  /** The same, around the outer corner. */
  fan: `M0 0H${c}A${c} ${c} 0 0 1 0 ${c}Z`,
  /** A petal, pointing out. */
  petal: `M0 0A${c} ${c} 0 0 1 ${c} ${c}A${c} ${c} 0 0 1 0 0Z`,
  /** A block with the logo's diagonal for a top. */
  rise: `M0 ${c}V${n(RISE * 2)}L${c} 0V${c}Z`,
  /** Two stems, the second taller, both cut on the diagonal. */
  stems: `M0 ${c}V${n(RISE + 3.4)}L${s} 3.4V${c}ZM${n(c - s)} ${c}V${RISE}L${c} 0V${c}Z`,
  /** A corner. */
  bracket: `M0 0H${c}V${s}H${s}V${c}H0Z`,
  /** A block with one round corner. */
  tab: `M0 ${c}V${half}A${half} ${half} 0 0 1 ${half} 0H${c}V${c}Z`,
} as const
export type PieceId = keyof typeof PIECES
const PIECE_IDS = Object.keys(PIECES) as PieceId[]

/**
 * How a piece may be turned where it goes round the centre. Only so that what it makes has no arms bent the same way
 * round: a hooked cross must never come out of this, whatever the handle.
 */
export const TURNS: Record<PieceId, readonly number[]> = {
  cup: [0, 180],
  shoulder: [0, 90],
  bowl: [0, 180],
  wedge: [0, 90, 180, 270],
  fan: [0, 90, 180, 270],
  petal: [0, 90],
  rise: [0, 90, 180, 270],
  stems: [0],
  bracket: [0, 180],
  tab: [0, 90, 180, 270],
}
/** In a mirror image nothing goes round, so there any turn will do. */
const ANY_TURN = [0, 90, 180, 270]

/** The usual tile: a shade below the cards. */
export const TILE = '#150c06'

/** [tile, the mark, its second colour]. Warm, and both stand out from the tile. */
export const PALETTES: ReadonlyArray<readonly [tile: string, main: string, second: string]> = [
  [TILE, '#f97424', '#ffc79c'],
  [TILE, '#ff8a3d', '#fbbf24'],
  ['#170d06', '#fbbf24', '#f97424'],
  ['#180b07', '#ee5f34', '#ffc79c'],
  ['#160e08', '#eaa868', '#f97424'],
  ['#160b04', '#ffc79c', '#f97424'],
  ['#251005', '#f97424', '#fbbf24'],
  ['#210e08', '#f2785c', '#fbd38d'],
]

/**
 * How four pieces make a mark: the same one all the way round, two taking turns, or a left half and its mirror image.
 */
type Plan = 'spin' | 'pair' | 'mirror'
const PLANS: readonly Plan[] = ['spin', 'spin', 'pair', 'pair', 'mirror']

export interface MarkPiece {
  path: string
  /** An SVG transform that puts it in its place. */
  transform: string
  /** In the second colour. */
  second: boolean
}

export interface AvatarMark {
  tile: string
  main: string
  second: string
  /** The whole mark's own turn about the centre (45: it stands on its corner), and its size. */
  turn: 0 | 45
  scale: number
  pieces: MarkPiece[]
}

/** The four cells, going round from the top left, and how far a piece is turned in each so that it faces the centre. */
const near = SIZE / 2 - GAP / 2 - CELL
const far = SIZE / 2 + GAP / 2
const CELLS = [
  { x: near, y: near, turn: 0 },
  { x: far, y: near, turn: 90 },
  { x: far, y: far, turn: 180 },
  { x: near, y: far, turn: 270 },
] as const

function place(cell: (typeof CELLS)[number], turn: number, mirrored = false): string {
  const parts = [`translate(${n(cell.x)} ${n(cell.y)})`]
  if (mirrored) parts.push(`translate(${CELL} 0) scale(-1 1)`)
  if (turn % 360) parts.push(`rotate(${turn % 360} ${half} ${half})`)
  return parts.join(' ')
}

/** One piece all the way round: what the badges are made of, too. `odd`: the one of the four that stands out. */
export function spin(piece: PieceId, turn: number, odd?: number): MarkPiece[] {
  return CELLS.map((cell, i) => ({ path: PIECES[piece], transform: place(cell, cell.turn + turn), second: i === odd }))
}

export function avatarMark(handle: string): AvatarMark {
  const random = seeded(`mark ${handle.toLowerCase()}`)
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!
  const [tile, main, second] = pick(PALETTES)
  const plan = pick(PLANS)
  const first = pick(PIECE_IDS)
  const other = pick(PIECE_IDS.filter((id) => id !== first))
  const firstTurn = pick(plan === 'mirror' ? ANY_TURN : TURNS[first])
  const otherTurn = pick(plan === 'mirror' ? ANY_TURN : TURNS[other])
  // The same piece all the way round: one of the four stands out, the underrated one.
  const odd = Math.floor(random() * CELLS.length)
  // (A mirror image standing on its corner doesn't look like one.)
  const turn = pick<0 | 45>([0, 45])

  const spun = spin(first, firstTurn, odd)
  const pieces = CELLS.map((cell, i): MarkPiece => {
    if (plan === 'spin') return spun[i]!
    if (plan === 'pair') {
      const second = i % 2 === 1
      return { path: PIECES[second ? other : first], transform: place(cell, cell.turn + (second ? otherTurn : firstTurn)), second }
    }
    const top = i < 2
    const right = i === 1 || i === 2
    return { path: PIECES[top ? first : other], transform: place(cell, top ? firstTurn : otherTurn, right), second: !top }
  })
  const upright = plan === 'mirror' || turn === 0
  return { tile, main, second, turn: upright ? 0 : 45, scale: upright ? 1 : 0.84, pieces }
}
