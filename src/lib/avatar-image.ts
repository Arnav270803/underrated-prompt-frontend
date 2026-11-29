/**
 * From a picture someone picked to the file their pass shows: the square they chose, 256 × 256, as a small WebP. All in
 * the browser; drawing it anew also leaves behind whatever the file carried (EXIF, a GPS location).
 */
import { AVATAR_LIMITS } from '@/contract/limits'
import type { AvatarImage } from './api/types'
import { TILE } from './avatar-mark'
import type { Crop } from './crop'
import { encodeWithin } from './encode'
import { toBlob } from './image'

function square(side: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = side
  canvas.height = side
  // Without see-through pixels the file is smaller.
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) throw new Error('Your browser blocked image processing.')
  context.imageSmoothingQuality = 'high'
  return { canvas, context }
}

/** Halves the size step by step: one big step would skip over most of the picture's pixels. */
function shrink(picture: CanvasImageSource, crop: Crop, side: number): HTMLCanvasElement {
  let size = side
  while (size * 2 < crop.side) size *= 2
  let source: { image: CanvasImageSource } & Crop = { image: picture, ...crop }
  let canvas: HTMLCanvasElement
  do {
    const next = square(size)
    // Pictures with see-through parts get the same dark tile the marks have.
    next.context.fillStyle = TILE
    next.context.fillRect(0, 0, size, size)
    next.context.drawImage(source.image, source.x, source.y, source.side, source.side, 0, 0, size, size)
    canvas = next.canvas
    source = { image: canvas, x: 0, y: 0, side: size }
    size /= 2
  } while (size >= side)
  return canvas
}

export async function makeAvatar(picture: CanvasImageSource, crop: Crop): Promise<AvatarImage> {
  const canvas = shrink(picture, crop, AVATAR_LIMITS.side)
  const blob = await encodeWithin((type, quality) => toBlob(canvas, type, quality), {
    target: AVATAR_LIMITS.targetBytes,
    max: AVATAR_LIMITS.maxBytes,
  })
  if (!blob) throw new Error("This browser couldn't make the picture. Try another one, or another browser.")
  return { blob, contentType: blob.type as AvatarImage['contentType'] }
}
