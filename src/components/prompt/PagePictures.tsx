import { type ReactNode, useState } from 'react'
import type { PromptImage } from '@/lib/api/types'
import { cn } from '@/lib/cn'
import type { PagePictures as Pictures } from '@/lib/prompt-page'
import { BeforeAfter } from './previews'

/** A picture is as wide as the column. One that isn't clearly wider than high stops here, or the prompt would be a screen away. */
const MAX_HEIGHT = 'min(64vh, 560px)'
const isTall = (ratio: number) => ratio < 1.25

/** What the prompt made: its pictures, above it. */
export function PagePictures({ pictures, className }: { pictures: Pictures; className?: string }) {
  return (
    <section aria-label="Example result" className={className}>
      {pictures.kind === 'beforeAfter' ? <Slider before={pictures.before} after={pictures.after} /> : <Gallery images={pictures.images} />}
    </section>
  )
}

/** The frame. What a picture leaves free beside it is filled with a blur of itself. */
function Stage({ backdrop, children }: { backdrop: PromptImage; children: ReactNode }) {
  return (
    <div className="relative grid place-items-center overflow-hidden rounded-[20px] border border-line bg-card-2">
      <img src={backdrop.thumbUrl ?? backdrop.url} alt="" className="absolute inset-0 size-full scale-125 object-cover opacity-40 blur-2xl" />
      {children}
    </div>
  )
}

function Slider({ before, after }: { before: PromptImage; after: PromptImage }) {
  const ratio = after.width / after.height
  return (
    <Stage backdrop={after}>
      <div className="relative" style={{ aspectRatio: String(ratio), width: isTall(ratio) ? `min(100%, calc(${MAX_HEIGHT} * ${ratio}))` : '100%' }}>
        <BeforeAfter before={before} after={after} size="page" />
      </div>
    </Stage>
  )
}

function Gallery({ images }: { images: readonly PromptImage[] }) {
  const [selected, setSelected] = useState(0)
  const current = images[selected] ?? images[0]
  if (!current) return null
  const ratio = current.width / current.height
  return (
    <>
      <Stage backdrop={current}>
        <img
          src={current.url}
          alt={current.alt}
          className="relative w-full object-contain"
          style={{ aspectRatio: String(ratio), maxHeight: isTall(ratio) ? MAX_HEIGHT : undefined }}
        />
      </Stage>
      {images.length > 1 && (
        <div className="mt-3 flex gap-2">
          {images.map((image, i) => (
            <button
              key={image.url}
              type="button"
              onClick={() => setSelected(i)}
              aria-label={`Show image ${i + 1}`}
              aria-pressed={i === selected}
              className={cn(
                'h-16 w-20 overflow-hidden rounded-lg border-2 transition-[border-color,opacity]',
                i === selected ? 'border-accent' : 'border-transparent opacity-70 hover:opacity-100',
              )}
            >
              <img src={image.thumbUrl ?? image.url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </>
  )
}
