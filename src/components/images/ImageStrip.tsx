import { useState } from 'react'
import type { PromptImage } from '@/lib/api/types'
import { imageLabel } from '@/lib/images'
import { Lightbox } from './Lightbox'

/** In the review queue: every image that was sent along, whole, with what its maker says about it. A click enlarges one. */
export function ImageStrip({ images, title }: { images: readonly PromptImage[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null)
  if (!images.length) return null
  return (
    <div>
      <p className="text-[12.5px] font-semibold text-muted">
        {images.length} {images.length === 1 ? 'image' : 'images'}
      </p>
      <ul className="mt-1.5 flex flex-wrap gap-2.5">
        {images.map((image, i) => (
          <li key={image.id ?? image.url} className="w-[132px]">
            <button
              type="button"
              onClick={() => setOpen(i)}
              aria-label={`Enlarge: ${imageLabel(image, i, images.length, title)}`}
              className="block h-[92px] w-full cursor-zoom-in overflow-hidden rounded-lg border border-line bg-inset transition-colors hover:border-line-3"
            >
              <img src={image.thumbUrl ?? image.url} alt="" loading="lazy" decoding="async" className="size-full object-contain" />
            </button>
            <p className="mt-1 break-words text-[11.5px] leading-snug text-muted">
              {image.role === 'input' && <span className="font-semibold text-fg-2">Starting image. </span>}
              {image.alt.trim() || 'No description'}
            </p>
          </li>
        ))}
      </ul>
      <Lightbox images={images} title={title} index={open} onIndex={setOpen} />
    </div>
  )
}
