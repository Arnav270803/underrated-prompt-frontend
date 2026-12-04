import { Expand, SquareSplitHorizontal } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Lightbox } from '@/components/images/Lightbox'
import type { PromptImage } from '@/lib/api/types'
import { cn } from '@/lib/cn'
import { imageLabel } from '@/lib/images'
import { type PagePictures as Pictures, picturesOf } from '@/lib/prompt-page'
import { BeforeAfter } from './previews'

/** A picture is as wide as the column. One that isn't clearly wider than high stops here, or the prompt would be a screen away. */
/** How tall a tall picture may be: lower on a phone (the section's class), where it comes before the title. */
const MAX_HEIGHT = 'var(--picture-max, min(64vh, 560px))'
const isTall = (ratio: number) => ratio < 1.25

/** Before and after together, or one picture. */
type Slide = { before: PromptImage; image: PromptImage } | { before?: undefined; image: PromptImage }

function slidesOf(pictures: Pictures): Slide[] {
  if (pictures.kind === 'images') return pictures.images.map((image) => ({ image }))
  const { before, after, more = [] } = pictures
  return [{ before, image: after }, ...more.map((image) => ({ image }))]
}

/**
 * What a prompt or a skill made: its pictures, above it, one at a time, the others in a row under it. A click shows one as
 * large as the window.
 */
export function PagePictures({ pictures, title, className }: { pictures: Pictures; title: string; className?: string }) {
  const [selected, setSelected] = useState(0)
  const [open, setOpen] = useState<number | null>(null)
  const slides = slidesOf(pictures)
  const all = picturesOf(pictures)
  const current = slides[selected] ?? slides[0]
  if (!current) return null
  const enlarge = (image: PromptImage) => setOpen(all.indexOf(image))
  const label = (image: PromptImage) => imageLabel(image, all.indexOf(image), all.length, title)

  return (
    <section aria-label="Example result" className={cn('max-sm:[--picture-max:min(44vh,400px)]', className)}>
      <Stage backdrop={current.image}>
        {current.before ? (
          <Slider before={current.before} after={current.image} onEnlarge={() => enlarge(current.image)} />
        ) : (
          <Picture image={current.image} label={label(current.image)} onEnlarge={() => enlarge(current.image)} />
        )}
      </Stage>
      {slides.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {slides.map(({ before, image }, i) => (
            <button
              key={image.url}
              type="button"
              onClick={() => setSelected(i)}
              aria-label={before ? 'Show before and after' : `Show image ${i + 1}`}
              aria-pressed={i === selected}
              className={cn(
                'relative h-16 w-20 overflow-hidden rounded-lg border-2 transition-[border-color,opacity]',
                i === selected ? 'border-accent' : 'border-transparent opacity-70 hover:opacity-100',
              )}
            >
              <img src={image.thumbUrl ?? image.url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
              {before && (
                <span className="absolute inset-0 grid place-items-center bg-black/35">
                  <SquareSplitHorizontal className="size-5 text-white" aria-hidden />
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      <Lightbox images={all} title={title} index={open} onIndex={setOpen} />
    </section>
  )
}

/** The frame. What a picture leaves free beside it is filled with a blur of itself. */
function Stage({ backdrop, children }: { backdrop: PromptImage; children: ReactNode }) {
  return (
    <div className="relative grid place-items-center overflow-hidden rounded-[12px] border border-line bg-card-2">
      <img src={backdrop.thumbUrl ?? backdrop.url} alt="" className="absolute inset-0 size-full scale-125 object-cover opacity-40 blur-2xl" />
      {children}
    </div>
  )
}

const CORNER = 'absolute right-3 top-3 grid size-9 place-items-center rounded-lg bg-black/60 text-white backdrop-blur-sm'

function Picture({ image, label, onEnlarge }: { image: PromptImage; label: string; onEnlarge: () => void }) {
  const ratio = image.width / image.height
  return (
    <button type="button" onClick={onEnlarge} aria-label={`Enlarge: ${label}`} className="group relative block w-full cursor-zoom-in -outline-offset-2">
      <img
        src={image.url}
        alt={label}
        decoding="async"
        className="w-full object-contain"
        style={{ aspectRatio: String(ratio), maxHeight: isTall(ratio) ? MAX_HEIGHT : undefined }}
      />
      <span
        aria-hidden
        className={cn(CORNER, 'opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-100')}
      >
        <Expand className="size-[17px]" />
      </span>
    </button>
  )
}

/** (A click on it moves the divider, so enlarging has a button of its own.) */
function Slider({ before, after, onEnlarge }: { before: PromptImage; after: PromptImage; onEnlarge: () => void }) {
  const ratio = after.width / after.height
  return (
    <div className="relative" style={{ aspectRatio: String(ratio), width: isTall(ratio) ? `min(100%, calc(${MAX_HEIGHT} * ${ratio}))` : '100%' }}>
      <BeforeAfter before={before} after={after} size="page" />
      <button type="button" onClick={onEnlarge} aria-label="Enlarge the images" title="Enlarge" className={cn(CORNER, 'transition-colors hover:bg-black/80')}>
        <Expand className="size-[17px]" aria-hidden />
      </button>
    </div>
  )
}
