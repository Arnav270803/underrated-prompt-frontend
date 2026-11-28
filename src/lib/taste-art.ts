/**
 * The picture that goes with your taste: clay bowls on a warm table, seen from above. Each bowl is one of your top
 * types, as big as its share, with the type's sign in the bottom; each stick is one of your top tags. Drawn on a
 * canvas from the taste alone: the same taste makes the same picture every time (arranged to suit the shape of the
 * space it gets), and it never uses a creator's images.
 *
 * The geometry is pure (tested by test/taste-art.test.ts); only the draw… functions need a canvas.
 */
import type { PromptType } from './api/types'
import { type Taste, tasteTitle } from './taste.ts'

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface Bowl {
  x: number
  y: number
  r: number
}

/* ---------------------------------------------------------------- geometry */

/** Numbers from 0 to 1 that look random but always come in the same order for the same text. */
export function seeded(text: string): () => number {
  let state = 2166136261
  for (let i = 0; i < text.length; i++) state = Math.imul(state ^ text.charCodeAt(i), 16777619)
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Space between bowls, in units of a 100% bowl's radius. */
const GAP = 0.07
const ANGLES = 72
/** How much of the box the bowls fill, and the biggest a single bowl gets (radius, of the shorter side). */
const FILL = 0.88
const MAX_RADIUS = 0.37

function bounds(bowls: readonly Bowl[]) {
  const left = Math.min(...bowls.map((b) => b.x - b.r))
  const right = Math.max(...bowls.map((b) => b.x + b.r))
  const top = Math.min(...bowls.map((b) => b.y - b.r))
  const bottom = Math.max(...bowls.map((b) => b.y + b.r))
  return { left, right, top, bottom }
}

/**
 * One bowl per share, its area in proportion to it, side by side so that they fill a width × height box as well as
 * they can, and centred in it. `random` only turns the arrangement.
 */
export function layoutBowls(percents: readonly number[], width: number, height: number, random: () => number): Bowl[] {
  const bowls: Bowl[] = []
  for (const percent of percents) {
    const r = Math.sqrt(Math.max(1, percent) / 100)
    const turn = random() * Math.PI * 2
    if (!bowls.length) {
      bowls.push({ x: 0, y: 0, r })
      continue
    }
    let best: Bowl | null = null
    let bestCost = Infinity
    for (const anchor of bowls) {
      for (let k = 0; k < ANGLES; k++) {
        const angle = turn + (k / ANGLES) * Math.PI * 2
        const distance = anchor.r + r + GAP
        const spot = { x: anchor.x + Math.cos(angle) * distance, y: anchor.y + Math.sin(angle) * distance, r }
        if (bowls.some((other) => Math.hypot(other.x - spot.x, other.y - spot.y) < other.r + r + GAP - 1e-9)) continue
        // The arrangement that leaves the bowls biggest in this box; of those, the most compact.
        const { left, right, top, bottom } = bounds([...bowls, spot])
        const cost = Math.max((right - left) / width, (bottom - top) / height) + (0.02 * Math.hypot(spot.x, spot.y)) / Math.max(width, height)
        if (cost < bestCost - 1e-9) {
          best = spot
          bestCost = cost
        }
      }
    }
    if (best) bowls.push(best)
  }
  if (!bowls.length) return []

  const { left, right, top, bottom } = bounds(bowls)
  const biggest = Math.max(...bowls.map((b) => b.r))
  const scale = Math.min((width * FILL) / (right - left), (height * FILL) / (bottom - top), (Math.min(width, height) * MAX_RADIUS) / biggest)
  return bowls.map((b) => ({
    x: width / 2 + (b.x - (left + right) / 2) * scale,
    y: height / 2 + (b.y - (top + bottom) / 2) * scale,
    r: b.r * scale,
  }))
}

export interface Stick {
  x: number
  y: number
  length: number
  width: number
  angle: number
}

/** Short sticks in the free space between the bowls and the edges. Fewer than asked for when there's no room. */
export function layoutSticks(count: number, bowls: readonly Bowl[], width: number, height: number, random: () => number): Stick[] {
  const side = Math.min(width, height)
  const sticks: Stick[] = []
  for (let attempt = 0; attempt < 240 && sticks.length < count; attempt++) {
    const length = side * (0.15 + random() * 0.09)
    const stick = { x: width * (0.06 + random() * 0.88), y: height * (0.06 + random() * 0.88), length, width: side * 0.052, angle: random() * Math.PI }
    const reach = length / 2 + side * 0.02
    const free =
      bowls.every((b) => Math.hypot(b.x - stick.x, b.y - stick.y) > b.r + reach) &&
      sticks.every((s) => Math.hypot(s.x - stick.x, s.y - stick.y) > s.length / 2 + reach)
    if (free) sticks.push(stick)
  }
  return sticks
}

/* ---------------------------------------------------------------- drawing */

type Canvas = CanvasRenderingContext2D

/** Starts a path: a rectangle with round corners. (Canvas has its own since 2022; this works in older browsers too.) */
export function roundedRect(ctx: Canvas, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + width, y, x + width, y + height, r)
  ctx.arcTo(x + width, y + height, x, y + height, r)
  ctx.arcTo(x, y + height, x, y, r)
  ctx.arcTo(x, y, x + width, y, r)
  ctx.closePath()
}

/** Each type's sign, on a 24×24 grid. */
const SIGNS: Record<PromptType, string> = {
  image: 'M3 18l6-7 4 4.5 2.5-2.5L21 18M18 7.5a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 1 1 3.6 0',
  video: 'M8 5.5v13l11-6.500z',
  writing: 'M4 7h16M4 12h16M4 17h9',
  coding: 'M8.500 6.500L3 12l5.500 5.500M15.500 6.500L21 12l-5.500 5.500',
  audio: 'M4 10v4M8 6.500v11M12 3.500v17M16 7.500v9M20 10v4',
  learning: 'M2.500 9.500L12 5l9.500 4.500L12 14zM6.500 11.600V16c0 1.500 2.500 2.800 5.500 2.800s5.500-1.300 5.500-2.800v-4.400',
  business: 'M5 19v-5M12 19V5M19 19v-9',
  productivity: 'M4 12.500l5 5L20 6.500',
  fun: 'M5 5h14v14H5zM9 9h.01M15 9h.01M9 15h.01M15 15h.01M12 12h.01',
  other: 'M12 3.500v17M3.500 12h17M6 6l12 12M18 6L6 18',
}

function table(ctx: Canvas, width: number, height: number, random: () => number) {
  const base = ctx.createLinearGradient(0, 0, width, height)
  base.addColorStop(0, '#efb27c')
  base.addColorStop(1, '#c9713b')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, width, height)

  // Folds of cloth, from the top down, each in the shade of the one above it.
  const folds: Array<[light: string, dark: string]> = [
    ['#e39a5f', '#c8763c'],
    ['#d1803f', '#ad5b28'],
    ['#b9662f', '#92481f'],
    ['#9c4f24', '#743516'],
  ]
  folds.forEach(([light, dark], i) => {
    const y = height * (0.16 + i * 0.235 + (random() - 0.5) * 0.06)
    const swing = height * (0.09 + random() * 0.09) * (i % 2 ? -1 : 1)
    const path = new Path2D()
    path.moveTo(-width * 0.05, y + swing * 0.4)
    path.bezierCurveTo(width * 0.28, y - swing, width * 0.62, y + swing * 1.3, width * 1.05, y - swing * 0.5)
    path.lineTo(width * 1.05, height * 1.05)
    path.lineTo(-width * 0.05, height * 1.05)
    path.closePath()
    const fill = ctx.createLinearGradient(0, y - height * 0.08, 0, y + height * 0.3)
    fill.addColorStop(0, light)
    fill.addColorStop(1, dark)
    ctx.save()
    ctx.shadowColor = 'rgba(58, 20, 4, 0.5)'
    ctx.shadowBlur = height * 0.075
    ctx.shadowOffsetY = -height * 0.012
    ctx.fillStyle = fill
    ctx.fill(path)
    ctx.restore()
  })
}

/** A circle, or one with a scalloped edge of so many lobes. */
function outline(x: number, y: number, r: number, lobes: number): Path2D {
  const path = new Path2D()
  if (!lobes) {
    path.arc(x, y, r, 0, Math.PI * 2)
    return path
  }
  const steps = lobes * 18
  for (let k = 0; k < steps; k++) {
    const angle = (k / steps) * Math.PI * 2
    const radius = r * (0.965 + 0.045 * Math.sqrt(Math.abs(Math.sin((angle * lobes) / 2))))
    path.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius)
  }
  path.closePath()
  return path
}

function drawBowl(ctx: Canvas, { x, y, r }: Bowl, type: PromptType, lobes: number) {
  const disc = (radius: number) => {
    const path = new Path2D()
    path.arc(x, y, radius, 0, Math.PI * 2)
    return path
  }
  // The rim, lit from the top left, and the shadow the bowl throws.
  const rim = ctx.createLinearGradient(x - r * 0.75, y - r * 0.75, x + r * 0.75, y + r * 0.75)
  rim.addColorStop(0, '#fbcfa6')
  rim.addColorStop(0.42, '#d98548')
  rim.addColorStop(1, '#863c16')
  ctx.save()
  ctx.shadowColor = 'rgba(36, 11, 2, 0.66)'
  ctx.shadowBlur = r * 0.36
  ctx.shadowOffsetX = r * 0.13
  ctx.shadowOffsetY = r * 0.18
  ctx.fillStyle = rim
  ctx.fill(outline(x, y, r, lobes))
  ctx.restore()

  // Inside: the wall towards the light is in shade, the far wall catches it.
  const inside = ctx.createRadialGradient(x + r * 0.3, y + r * 0.36, r * 0.04, x, y, r * 0.87)
  inside.addColorStop(0, '#a9552a')
  inside.addColorStop(0.5, '#743213')
  inside.addColorStop(1, '#371405')
  ctx.fillStyle = inside
  ctx.fill(disc(r * 0.86))

  const floor = ctx.createRadialGradient(x + r * 0.06, y + r * 0.08, 0, x + r * 0.06, y + r * 0.08, r * 0.56)
  floor.addColorStop(0, 'rgba(151, 72, 33, 0.85)')
  floor.addColorStop(0.8, 'rgba(112, 48, 18, 0.5)')
  floor.addColorStop(1, 'rgba(112, 48, 18, 0)')
  ctx.fillStyle = floor
  ctx.fill(disc(r * 0.62))

  ctx.lineWidth = r * 0.02
  ctx.strokeStyle = 'rgba(32, 10, 1, 0.55)'
  ctx.stroke(disc(r * 0.86))
  // Light along the rim.
  ctx.lineCap = 'round'
  ctx.lineWidth = r * 0.034
  ctx.strokeStyle = 'rgba(255, 238, 217, 0.62)'
  ctx.beginPath()
  ctx.arc(x, y, r * 0.915, Math.PI * 1.06, Math.PI * 1.5)
  ctx.stroke()

  // The sign, cut into the clay: a dark edge under a light line.
  const size = r * 0.64
  const sign = new Path2D(SIGNS[type])
  for (const [shift, color] of [
    [0.7, 'rgba(24, 7, 0, 0.6)'],
    [0, 'rgba(255, 213, 172, 0.92)'],
  ] as const) {
    ctx.save()
    ctx.translate(x - size / 2, y - size / 2)
    ctx.scale(size / 24, size / 24)
    ctx.translate(shift, shift)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.lineWidth = 2
    ctx.strokeStyle = color
    ctx.stroke(sign)
    ctx.restore()
  }
}

function drawStick(ctx: Canvas, { x, y, length, width, angle }: Stick) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  const fill = ctx.createLinearGradient(0, -width / 2, 0, width / 2)
  fill.addColorStop(0, '#fbd9b4')
  fill.addColorStop(1, '#c9834c')
  ctx.shadowColor = 'rgba(48, 16, 3, 0.5)'
  ctx.shadowBlur = width * 0.5
  ctx.shadowOffsetX = width * 0.16
  ctx.shadowOffsetY = width * 0.26
  ctx.fillStyle = fill
  roundedRect(ctx, -length / 2, -width / 2, length, width, width / 2)
  ctx.fill()
  ctx.restore()
}

/** Draws the picture into a box. */
export function drawTasteArt(ctx: Canvas, taste: Taste, box: Box) {
  const { width, height } = box
  const random = seeded(`${tasteTitle(taste)} ${taste.shares.map((s) => s.type + s.percent).join(' ')} ${taste.tags.join(' ')}`)
  const bowls = layoutBowls(
    taste.shares.map((s) => s.percent),
    width,
    height,
    random,
  )
  const sticks = layoutSticks(taste.tags.length, bowls, width, height, random)

  ctx.save()
  ctx.translate(box.x, box.y)
  ctx.beginPath()
  ctx.rect(0, 0, width, height)
  ctx.clip()
  table(ctx, width, height, random)
  for (const stick of sticks) drawStick(ctx, stick)
  bowls.forEach((bowl, i) => drawBowl(ctx, bowl, taste.shares[i]!.type, i % 2 ? 16 : 0))

  // The room is darker than the table.
  const vignette = ctx.createRadialGradient(width * 0.42, height * 0.38, Math.min(width, height) * 0.3, width / 2, height / 2, Math.hypot(width, height) * 0.62)
  vignette.addColorStop(0, 'rgba(40, 12, 2, 0)')
  vignette.addColorStop(1, 'rgba(40, 12, 2, 0.46)')
  ctx.fillStyle = vignette
  ctx.fillRect(0, 0, width, height)
  ctx.restore()
}
