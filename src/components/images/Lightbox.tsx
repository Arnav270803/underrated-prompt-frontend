import { ChevronLeft, ChevronRight } from 'lucide-react'
import { type KeyboardEvent, type PointerEvent, useEffect, useRef } from 'react'
import { CloseButton, Modal } from '@/components/ui/Dialog'
import type { PromptImage } from '@/lib/api/types'
import { cn } from '@/lib/cn'
import { imageLabel, stepped } from '@/lib/images'

interface LightboxProps {
  images: readonly PromptImage[]
  /** What they belong to: names an image that has no description of its own. */
  title: string
  /** Which one is shown. Null: closed. */
  index: number | null
  onIndex: (index: number | null) => void
}

/**
 * Images as large as the window, one at a time. Arrow keys, the buttons or a swipe lead to the others; Escape, the cross or
 * a click beside the image closes it (and the focus goes back to what opened it: the browser's own dialog does that).
 */
export function Lightbox({ images, title, index, onIndex }: LightboxProps) {
  return (
    <Modal
      open={index !== null}
      onClose={() => onIndex(null)}
      label={`Images: ${title}`}
      className="h-dvh max-h-none w-full max-w-none border-none bg-ink/95"
    >
      {index !== null && <Stage images={images} title={title} index={index} onIndex={onIndex} />}
    </Modal>
  )
}

const ARROW =
  'grid size-11 shrink-0 place-items-center rounded-full border border-line-2 bg-card/90 text-fg-2 transition-colors hover:border-line-3 hover:text-fg'

function Stage({ images, title, index, onIndex }: { images: readonly PromptImage[]; title: string; index: number; onIndex: (index: number | null) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const start = useRef<{ x: number; y: number } | null>(null)
  const total = images.length
  const image = images[index] ?? images[0]
  const many = total > 1
  const go = (step: number) => many && onIndex(stepped(index, step, total))

  // The page behind it would scroll along. (With Ctrl it's the browser's zoom.)
  useEffect(() => {
    const element = box.current
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) event.preventDefault()
    }
    element?.addEventListener('wheel', onWheel, { passive: false })
    return () => element?.removeEventListener('wheel', onWheel)
  }, [])

  // The ones beside it, so that going there is instant.
  useEffect(() => {
    if (total < 2) return
    for (const step of [1, -1]) new Image().src = images[stepped(index, step, total)]!.url
  }, [images, index, total])

  if (!image) return null

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight') go(1)
    else if (event.key === 'ArrowLeft') go(-1)
    else if (event.key === 'Home') onIndex(0)
    else if (event.key === 'End') onIndex(total - 1)
    else return
    event.preventDefault()
  }
  const onPointerDown = (event: PointerEvent) => {
    start.current = event.isPrimary ? { x: event.clientX, y: event.clientY } : null
  }
  const onPointerUp = (event: PointerEvent) => {
    if (!start.current || event.pointerType === 'mouse') return
    const [dx, dy] = [event.clientX - start.current.x, event.clientY - start.current.y]
    start.current = null
    if (Math.abs(dx) > 48 && Math.abs(dx) > 2 * Math.abs(dy)) go(dx < 0 ? 1 : -1)
  }
  /** Beside the image, not on it. */
  const closeBeside = (event: { target: EventTarget; currentTarget: EventTarget }) => {
    if (event.target === event.currentTarget) onIndex(null)
  }

  return (
    <div ref={box} onKeyDown={onKeyDown} className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between gap-4 px-4">
        <p aria-live="polite" className="min-w-0 truncate text-[13.5px] text-muted">
          {many && (
            <span className="mr-3 font-semibold tabular-nums text-fg">
              {index + 1} <span className="text-faint">/</span> {total}
              <span className="sr-only">, </span>
            </span>
          )}
          {title}
        </p>
        <CloseButton onClick={() => onIndex(null)} className="size-10" />
      </div>
      <div onClick={closeBeside} onPointerDown={onPointerDown} onPointerUp={onPointerUp} className="relative min-h-0 flex-1 touch-pinch-zoom">
        <div onClick={closeBeside} className="absolute inset-x-3 inset-y-0 sm:inset-x-20">
          <img
            key={image.url}
            src={image.url}
            alt={imageLabel(image, index, total, title)}
            width={image.width}
            height={image.height}
            draggable={false}
            className="absolute inset-0 m-auto h-auto max-h-full w-auto max-w-full select-none rounded-lg object-contain"
          />
        </div>
        {many && (
          <>
            <button type="button" aria-label="Previous image" onClick={() => go(-1)} className={cn(ARROW, 'absolute left-3 top-1/2 -translate-y-1/2 sm:left-5')}>
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button type="button" aria-label="Next image" onClick={() => go(1)} className={cn(ARROW, 'absolute right-3 top-1/2 -translate-y-1/2 sm:right-5')}>
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </>
        )}
      </div>
      <p className="flex min-h-14 shrink-0 items-center justify-center px-6 py-3 text-center text-[13.5px] leading-snug text-fg-2">
        {[image.role === 'input' && 'Starting image', image.alt.trim()].filter(Boolean).join(' · ')}
      </p>
    </div>
  )
}
