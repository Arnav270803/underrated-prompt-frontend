/**
 * The image people share: their taste's name, its picture and bars, and the site's logo. Drawn on a canvas in the
 * browser; nothing is uploaded.
 */
import { MARK } from '@/components/brand/mark'
import { TYPE_BY_ID } from './catalog'
import { ROLE_LABEL, type Taste, tasteTitle } from './taste'
import { drawTasteArt, roundedRect } from './taste-art'

/** 3:4, which the main social apps show uncropped. */
export const CARD = { width: 1080, height: 1440 } as const

const PAD = 80
const COLOR = { card: '#1b140e', fg: '#f6f1ea', track: '#3a2416', accent: MARK.tile }
const ROW = 80
const font = (weight: number, size: number) => `${weight} ${size}px "Inter Variable", Inter, "Segoe UI", sans-serif`

/** The type's own name: "Image", "Coding". */
const label = (taste: Taste, i: number) => TYPE_BY_ID[taste.shares[i]!.type].label

/** Squeezes a line into `width` by making it smaller, never by cutting it. */
function fitted(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, width: number): string {
  ctx.font = font(weight, size)
  const measured = ctx.measureText(text).width
  return measured <= width ? font(weight, size) : font(weight, Math.floor((size * width) / measured))
}

export function drawTasteCard(ctx: CanvasRenderingContext2D, taste: Taste) {
  const inner = CARD.width - PAD * 2
  ctx.fillStyle = COLOR.card
  ctx.fillRect(0, 0, CARD.width, CARD.height)
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'

  // "Golden-hour" over "Maker"
  ctx.fillStyle = COLOR.fg
  ctx.font = fitted(ctx, taste.vibe, 700, 96, inner)
  ctx.fillText(taste.vibe, PAD - 4, 166)
  ctx.font = font(700, 96)
  ctx.fillText(ROLE_LABEL[taste.role], PAD - 4, 268)

  // The bars sit above the logo; the picture takes the rest.
  const rows = taste.shares.length
  const barsTop = 1190 - rows * ROW
  const art = { x: PAD, y: 324, width: inner, height: barsTop - 324 - 44 }
  ctx.save()
  roundedRect(ctx, art.x, art.y, art.width, art.height, 44)
  ctx.clip()
  drawTasteArt(ctx, taste, art)
  ctx.restore()

  const barX = PAD + 300
  const barWidth = inner - 300 - 130
  taste.shares.forEach((share, i) => {
    const middle = barsTop + ROW * i + ROW / 2
    ctx.fillStyle = COLOR.fg
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.font = fitted(ctx, label(taste, i), 500, 42, 270)
    ctx.fillText(label(taste, i), PAD, middle)
    ctx.font = font(600, 42)
    ctx.textAlign = 'right'
    ctx.fillText(`${share.percent}%`, CARD.width - PAD, middle)
    for (const [color, width] of [
      [COLOR.track, barWidth],
      [COLOR.accent, Math.max(20, (barWidth * share.percent) / 100)],
    ] as const) {
      ctx.fillStyle = color
      roundedRect(ctx, barX, middle - 11, width, 20, 10)
      ctx.fill()
    }
  })

  // The mark and the wordmark, as on the site.
  const size = 124
  const top = CARD.height - PAD - size
  ctx.save()
  ctx.translate(PAD, top)
  ctx.scale(size / 40, size / 40)
  ctx.fillStyle = MARK.tile
  roundedRect(ctx, 0, 0, 40, 40, MARK.radius)
  ctx.fill()
  ctx.fillStyle = MARK.ink
  ctx.fill(new Path2D(MARK.glyph))
  ctx.restore()
  ctx.fillStyle = COLOR.fg
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = font(700, 54)
  ctx.fillText('Underrated', PAD + size + 34, top + 54)
  ctx.fillText('Prompts', PAD + size + 34, top + 112)
}

/** "my-taste-golden-hour-maker.png" */
export const cardFileName = (taste: Taste) => `my-taste-${tasteTitle(taste).toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`

/** The image as a PNG file. Throws if the browser refuses to make one. */
export async function renderTasteCard(taste: Taste): Promise<File> {
  // A canvas draws with whatever is loaded right now: wait for the site's font first (the page may not have used
  // these weights yet). Without it, it falls back to the system font.
  await Promise.all([500, 600, 700].map((weight) => document.fonts.load(font(weight, 48)).catch(() => [])))
  const canvas = document.createElement('canvas')
  canvas.width = CARD.width
  canvas.height = CARD.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser cannot make the image.')
  drawTasteCard(ctx, taste)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('This browser cannot make the image.')
  return new File([blob], cardFileName(taste), { type: 'image/png' })
}
