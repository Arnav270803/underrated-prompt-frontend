/** Making an image file that is small enough. The encoder is passed in, so this has no browser in it (test/encode.test.ts). */

export interface Encoded {
  size: number
  /** What the browser really made: one that can't make WebP answers with something else. */
  type: string
}

export type Encode<T extends Encoded> = (type: string, quality: number) => Promise<T | null>

/** Best first. */
export const QUALITIES = [0.9, 0.82, 0.74, 0.66, 0.58, 0.5, 0.42, 0.34]

/**
 * The best WebP no larger than `target` bytes (JPEG where the browser can't make WebP), lowering the quality until it
 * fits. If nothing reaches the target, the smallest one is good enough up to `max`; above that, null.
 */
export async function encodeWithin<T extends Encoded>(encode: Encode<T>, limits: { target: number; max: number }): Promise<T | null> {
  let type = 'image/webp'
  let smallest: T | null = null
  for (const quality of QUALITIES) {
    let made = await encode(type, quality)
    if (made && made.type !== type && type === 'image/webp') {
      type = 'image/jpeg'
      made = await encode(type, quality)
    }
    if (!made || made.type !== type) return null
    if (made.size <= limits.target) return made
    if (!smallest || made.size < smallest.size) smallest = made
  }
  return smallest && smallest.size <= limits.max ? smallest : null
}
