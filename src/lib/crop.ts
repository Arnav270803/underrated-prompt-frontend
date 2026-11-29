/**
 * The square cut out of a picture, in the picture's own pixels. Pure (tested by test/crop.test.ts); the dialog that
 * uses it draws the picture.
 */
export interface Size {
  width: number
  height: number
}

export interface Crop {
  x: number
  y: number
  side: number
}

export const MAX_ZOOM = 5

/** The largest square the picture has, from its middle. Zoom 1. */
export function widestCrop({ width, height }: Size): Crop {
  const side = Math.min(width, height)
  return { x: (width - side) / 2, y: (height - side) / 2, side }
}

/** How far in: 1 is the widest, MAX_ZOOM the closest. */
export const zoomOf = (crop: Crop, image: Size): number => Math.min(image.width, image.height) / crop.side

const between = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** The nearest square that is inside the picture, and not closer than MAX_ZOOM. */
export function clampCrop(crop: Crop, image: Size): Crop {
  const widest = Math.min(image.width, image.height)
  const side = between(crop.side, widest / MAX_ZOOM, widest)
  return { x: between(crop.x, 0, image.width - side), y: between(crop.y, 0, image.height - side), side }
}

/** Moves the square over the picture, as far as there is picture. */
export function moveCrop(crop: Crop, dx: number, dy: number, image: Size): Crop {
  return clampCrop({ ...crop, x: crop.x + dx, y: crop.y + dy }, image)
}

/** Zooms in or out around a point of the square (0 to 1 across and down): what's there stays there, if it can. */
export function zoomCrop(crop: Crop, zoom: number, image: Size, at = { x: 0.5, y: 0.5 }): Crop {
  const side = Math.min(image.width, image.height) / between(zoom, 1, MAX_ZOOM)
  return clampCrop({ x: crop.x + (crop.side - side) * at.x, y: crop.y + (crop.side - side) * at.y, side }, image)
}
