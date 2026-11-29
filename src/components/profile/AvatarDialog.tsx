import { ImageOff, ImagePlus, Minus, Plus } from 'lucide-react'
import { type CSSProperties, type KeyboardEvent, type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { useToast } from '@/components/ui/Toast'
import { ApiError, type CreatorProfile } from '@/lib/api/types'
import { makeAvatar } from '@/lib/avatar-image'
import { cn } from '@/lib/cn'
import { type Crop, MAX_ZOOM, moveCrop, type Size, widestCrop, zoomCrop, zoomOf } from '@/lib/crop'
import { useSetAvatar } from '@/lib/hooks/mutations'
import { ACCEPTED_IMAGE_TYPES, openImage } from '@/lib/image'
import { Avatar } from './Avatar'

/** Choose a picture, cut a square out of it, upload it; or go back to the generated mark. */
export function AvatarDialog({ open, onClose, profile }: { open: boolean; onClose: () => void; profile: CreatorProfile }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Your photo"
      description="It shows on your pass and next to your prompts, for everyone. Keep it kind: the moderator can take a photo down."
      className="max-h-[calc(100dvh-24px)] w-[min(400px,calc(100vw-32px))] overflow-y-auto"
    >
      <AvatarEditor profile={profile} onClose={onClose} />
    </Dialog>
  )
}

function AvatarEditor({ profile, onClose }: { profile: CreatorProfile; onClose: () => void }) {
  const [picture, setPicture] = useState<ImageBitmap | null>(null)
  const [crop, setCrop] = useState<Crop | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [making, setMaking] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const save = useSetAvatar()
  const toast = useToast()
  const busy = making || save.isPending

  // A decoded picture can be tens of megabytes: give it back when it's done with.
  useEffect(() => () => picture?.close(), [picture])

  const choose = async (file: File | undefined) => {
    if (!file || busy) return
    setError(null)
    try {
      const opened = await openImage(file)
      setPicture(opened)
      setCrop(widestCrop(opened))
    } catch (e) {
      setError(e instanceof Error ? e.message : "This browser couldn't read that image.")
    }
  }

  // (Said here: a toast would be behind the dialog.)
  const failed = (e: unknown) => setError((e instanceof ApiError && (e.fields?.avatar ?? e.message)) || (e instanceof Error ? e.message : 'Something went wrong. Please try again.'))

  const upload = async () => {
    if (!picture || !crop) return
    setError(null)
    setMaking(true)
    try {
      const image = await makeAvatar(picture, crop)
      await save.mutateAsync(image)
      toast({ title: 'Photo saved', description: 'Everyone else sees it within a minute or two.' })
      onClose()
    } catch (e) {
      failed(e)
    } finally {
      setMaking(false)
    }
  }

  const remove = () => {
    setError(null)
    save.mutate(null, {
      onSuccess: () => {
        toast({ title: 'Photo removed', description: 'Your pass shows your mark again.', tone: 'info' })
        onClose()
      },
      onError: failed,
    })
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        void choose(event.dataTransfer.files[0])
      }}
    >
      {picture && crop ? (
        <Cropper picture={picture} crop={crop} onChange={setCrop} disabled={busy} />
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className={cn(
            'flex w-full flex-col items-center gap-3 rounded-2xl border border-dashed px-4 py-6 transition-colors',
            dragging ? 'border-accent bg-accent/10' : 'border-line-2 hover:border-line-3 hover:bg-white/[0.02]',
          )}
        >
          <Avatar handle={profile.handle} src={profile.avatarUrl} size={112} />
          <span className="flex items-center gap-2 text-[14px] font-semibold text-fg">
            <ImagePlus className="size-[18px] text-muted" aria-hidden />
            {profile.avatarUrl ? 'Choose another photo' : 'Choose a photo'}
          </span>
          <span className="text-[12.5px] text-muted">JPG, PNG, WebP or AVIF</span>
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        className="hidden"
        aria-label="Choose a photo"
        onChange={(event) => {
          void choose(event.target.files?.[0])
          event.target.value = ''
        }}
      />

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-danger/10 px-4 py-3 text-[13.5px] text-danger-2">
          {error}
        </p>
      )}

      {picture ? (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button variant="primary" loading={busy} onClick={() => void upload()}>
            {busy ? 'Saving…' : 'Save photo'}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={() => input.current?.click()}>
            Choose another
          </Button>
        </div>
      ) : (
        profile.avatarUrl && (
          <Button variant="danger" loading={busy} onClick={remove} className="mt-4">
            <ImageOff className="size-4" aria-hidden /> Remove photo
          </Button>
        )
      )}
      <p className="mt-4 text-[12.5px] leading-relaxed text-muted">
        Cropped and made small in your browser. Nothing else from the file is uploaded, such as where it was taken.
      </p>
    </div>
  )
}

/* ---------------------------------------------------------------- cutting the square */

/** The browser's own slider has a cold grey track. */
const SLIDER = cn(
  'h-1.5 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-[linear-gradient(to_right,var(--color-accent)_var(--at),var(--color-line-2)_var(--at))]',
  '[&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-card [&::-webkit-slider-thumb]:bg-fg',
  '[&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-card [&::-moz-range-thumb]:bg-fg',
)

/** Pixels of the drawing: sharp on a dense screen. */
const VIEW = 640
const STEP = 0.04

function Cropper({ picture, crop, onChange, disabled }: { picture: ImageBitmap; crop: Crop; onChange: (crop: Crop) => void; disabled: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  // Events can come faster than renders: each works on the crop the one before it made.
  const latest = useRef(crop)
  const image: Size = { width: picture.width, height: picture.height }
  const zoom = zoomOf(crop, image)

  const set = (next: Crop) => {
    if (disabled) return
    latest.current = next
    onChange(next)
  }
  const zoomTo = (next: number, at?: { x: number; y: number }) => set(zoomCrop(latest.current, next, image, at))

  useLayoutEffect(() => {
    latest.current = crop
    const context = canvas.current?.getContext('2d')
    if (!context) return
    context.imageSmoothingQuality = 'high'
    context.clearRect(0, 0, VIEW, VIEW)
    context.drawImage(picture, crop.x, crop.y, crop.side, crop.side, 0, 0, VIEW, VIEW)
  }, [picture, crop])

  // React listens to the wheel passively, and the page would scroll along.
  const onWheel = useRef<(event: WheelEvent) => void>(() => undefined)
  onWheel.current = (event) => {
    event.preventDefault()
    const box = canvas.current!.getBoundingClientRect()
    const at = { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height }
    zoomTo(zoomOf(latest.current, image) * Math.exp(-event.deltaY * 0.0016), at)
  }
  useEffect(() => {
    const element = canvas.current
    const listener = (event: WheelEvent) => onWheel.current(event)
    element?.addEventListener('wheel', listener, { passive: false })
    return () => element?.removeEventListener('wheel', listener)
  }, [])

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }
  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const before = pointers.current.get(event.pointerId)
    if (!before) return
    const now = { x: event.clientX, y: event.clientY }
    const others = [...pointers.current].filter(([id]) => id !== event.pointerId).map(([, point]) => point)
    const other = others[0]
    const box = event.currentTarget.getBoundingClientRect()
    if (other) {
      // Two fingers: zoom around the point between them.
      const spread = (a: { x: number; y: number }) => Math.hypot(a.x - other.x, a.y - other.y)
      const at = { x: ((now.x + other.x) / 2 - box.left) / box.width, y: ((now.y + other.y) / 2 - box.top) / box.height }
      if (spread(before) > 0) zoomTo(zoomOf(latest.current, image) * (spread(now) / spread(before)), at)
    } else {
      const scale = latest.current.side / box.width
      set(moveCrop(latest.current, (before.x - now.x) * scale, (before.y - now.y) * scale, image))
    }
    pointers.current.set(event.pointerId, now)
  }
  const onPointerEnd = (event: PointerEvent<HTMLCanvasElement>) => pointers.current.delete(event.pointerId)

  const onKeyDown = (event: KeyboardEvent) => {
    const step = latest.current.side * (event.shiftKey ? STEP * 4 : STEP)
    const move = (dx: number, dy: number) => set(moveCrop(latest.current, dx, dy, image))
    if (event.key === 'ArrowLeft') move(-step, 0)
    else if (event.key === 'ArrowRight') move(step, 0)
    else if (event.key === 'ArrowUp') move(0, -step)
    else if (event.key === 'ArrowDown') move(0, step)
    else if (event.key === '+' || event.key === '=') zoomTo(zoom * 1.1)
    else if (event.key === '-') zoomTo(zoom / 1.1)
    else return
    event.preventDefault()
  }

  return (
    <div>
      <canvas
        ref={canvas}
        width={VIEW}
        height={VIEW}
        tabIndex={0}
        role="img"
        aria-label="Your photo, as it will look. Drag to move it, or use the arrow keys; plus and minus zoom."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
        className="mx-auto block aspect-square w-full max-w-[300px] cursor-grab touch-none select-none rounded-[22%] bg-ink active:cursor-grabbing"
      />
      <div className="mx-auto mt-4 flex max-w-[300px] items-center gap-3 text-muted">
        <Minus className="size-4 shrink-0" aria-hidden />
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          disabled={disabled}
          onChange={(event) => zoomTo(Number(event.target.value))}
          aria-label="Zoom"
          style={{ '--at': `${((zoom - 1) / (MAX_ZOOM - 1)) * 100}%` } as CSSProperties}
          className={SLIDER}
        />
        <Plus className="size-4 shrink-0" aria-hidden />
      </div>
    </div>
  )
}
