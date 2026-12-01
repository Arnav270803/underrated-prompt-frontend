import { ChevronLeft, ChevronRight, ImagePlus, LoaderCircle, RefreshCw, X } from 'lucide-react'
import { useRef, useState } from 'react'
import type { DraftImage, ImageRole } from '@/lib/api/types'
import { LIMITS } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { API_MODE } from '@/lib/config'
import { formatBytes } from '@/lib/format'
import { ACCEPTED_IMAGE_TYPES, compressImage } from '@/lib/image'
import { moved } from '@/lib/images'
import { makeId } from '@/lib/prompt-utils'

/** A picked file as it will be uploaded: shrunk and drawn anew, so nothing else the file carries comes along. */
async function makeDraft(file: File): Promise<Omit<DraftImage, 'role' | 'alt'>> {
  if (API_MODE !== 'live') {
    // Demo storage is small, so keep images modest.
    const { dataUrl, width, height, bytes } = await compressImage(file, { maxSide: 1000, maxBytes: 220_000 })
    return { id: makeId(8), url: dataUrl, width, height, bytes }
  }
  // Two files, both made here: full size for its own page, card size for grids. They're uploaded when the form is sent.
  const full = await compressImage(file, { maxSide: 1600, maxBytes: 1_400_000 })
  const thumb = await compressImage(file, { maxSide: 640, maxBytes: 280_000 })
  if (thumb.blob.type !== full.blob.type) throw new Error('Could not prepare that image. Try a JPG or PNG.')
  return {
    id: makeId(8),
    url: full.dataUrl,
    width: full.width,
    height: full.height,
    bytes: full.bytes,
    files: { full: full.blob, thumb: thumb.blob, contentType: full.blob.type },
  }
}

interface ImageUploaderProps {
  value: DraftImage[]
  onChange: (images: DraftImage[]) => void
  /** Whether an image can be a starting image, for a before/after slider (prompts). */
  roles?: boolean
}

/** Up to 4 images: added, described, put in order, replaced and removed. The first one is the cover. */
export function ImageUploader({ value, onChange, roles = false }: ImageUploaderProps) {
  const input = useRef<HTMLInputElement>(null)
  /** Which one the next picked file replaces. Null: it's a new one. */
  const replacing = useRef<string | null>(null)
  // Making the files takes a moment: what was changed meanwhile counts.
  const latest = useRef(value)
  latest.current = value
  const [busy, setBusy] = useState<string | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const room = LIMITS.images - value.length

  const change = (images: DraftImage[]) => {
    setError(null)
    onChange(images)
  }
  const edit = (id: string, next: Partial<DraftImage>) => change(value.map((img) => (img.id === id ? { ...img, ...next } : img)))

  const pick = (id: string | null) => {
    replacing.current = id
    if (!input.current) return
    input.current.multiple = id === null
    input.current.click()
  }

  const take = async (files: File[]) => {
    const target = replacing.current
    replacing.current = null
    if (!files.length || busy) return
    setError(null)
    if (!target && room <= 0) {
      setError(`That’s ${LIMITS.images} images already, which is the most. Remove one to add another.`)
      return
    }
    const taken = files.slice(0, target ? 1 : room)
    const problems: string[] = []
    if (!target && files.length > room) {
      problems.push(`Only the first ${room === 1 ? 'one was' : `${room} were`} added. ${LIMITS.images} images are the most.`)
    }
    setBusy(target ?? 'new')
    const made: Array<Omit<DraftImage, 'role' | 'alt'>> = []
    for (const file of taken) {
      try {
        made.push(await makeDraft(file))
      } catch (e) {
        const problem = e instanceof Error ? e.message : 'Could not read that image.'
        problems.push(files.length > 1 ? `${file.name}: ${problem}` : problem)
      }
    }
    setBusy(null)
    if (made.length) {
      const now = latest.current
      onChange(
        target
          ? now.map((img) => (img.id === target ? { ...made[0]!, role: img.role, alt: img.alt } : img))
          : [...now, ...made.map((image) => ({ ...image, role: 'result' as const, alt: '' }))].slice(0, LIMITS.images),
      )
    }
    setError(problems.join(' ') || null)
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        replacing.current = null
        void take(Array.from(e.dataTransfer.files))
      }}
    >
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {value.map((img, i) => (
          <Tile
            key={img.id}
            image={img}
            number={i + 1}
            total={value.length}
            roles={roles}
            busy={busy === img.id}
            onMove={(step) => change(moved(value, i, i + step))}
            onReplace={() => pick(img.id)}
            onRemove={() => change(value.filter((other) => other.id !== img.id))}
            onRole={(role) => edit(img.id, { role })}
            onAlt={(alt) => edit(img.id, { alt })}
          />
        ))}
        {room > 0 && (
          <li>
            <button
              type="button"
              onClick={() => pick(null)}
              className={cn(
                'flex aspect-[11/8] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-3 text-center transition-colors',
                dragging ? 'border-accent bg-accent/10' : 'border-line-2 hover:border-line-3 hover:bg-white/[0.02]',
              )}
            >
              {busy === 'new' ? <LoaderCircle className="size-6 animate-spin text-muted" aria-hidden /> : <ImagePlus className="size-6 text-muted" aria-hidden />}
              <span className="text-[13px] font-semibold text-fg-2">{busy === 'new' ? 'Optimizing…' : value.length ? 'Add another' : 'Add image'}</span>
              <span className="text-[11.5px] leading-snug text-faint">JPG, PNG or WebP</span>
            </button>
          </li>
        )}
      </ul>
      <input
        ref={input}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        multiple
        className="hidden"
        aria-label="Choose images"
        onChange={(e) => {
          void take(Array.from(e.target.files ?? []))
          e.target.value = ''
        }}
      />
      {error && (
        <p className="mt-2 text-[12.5px] text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

const TOOL = 'grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-white/[0.06] hover:text-fg disabled:pointer-events-none disabled:opacity-35'

/** Smaller than a form's own fields: four of them stand side by side. */
const ALT = 'h-8 w-full rounded-lg border border-line-2 bg-field-2 px-2 text-[12.5px] text-fg placeholder:text-faint outline-none transition focus:border-accent/70 focus:ring-2 focus:ring-accent/15'

interface TileProps {
  image: DraftImage
  number: number
  total: number
  roles: boolean
  busy: boolean
  onMove: (step: 1 | -1) => void
  onReplace: () => void
  onRemove: () => void
  onRole: (role: ImageRole) => void
  onAlt: (alt: string) => void
}

function Tile({ image, number, total, roles, busy, onMove, onReplace, onRemove, onRole, onAlt }: TileProps) {
  return (
    <li className="flex flex-col overflow-hidden rounded-xl border border-line-2 bg-card-2">
      <div className="relative aspect-[11/8] overflow-hidden">
        <img src={image.thumbUrl ?? image.url} alt="" className="absolute inset-0 size-full object-cover" />
        {busy && (
          <span className="absolute inset-0 grid place-items-center bg-black/50">
            <LoaderCircle className="size-6 animate-spin text-white" aria-label="Optimizing" />
          </span>
        )}
        <button
          type="button"
          onClick={onRemove}
          className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-black/70 text-white backdrop-blur hover:bg-black"
          aria-label={`Remove image ${number}`}
        >
          <X className="size-3.5" />
        </button>
        {total > 1 && number === 1 && (
          <span className="absolute left-2 top-2 rounded-md bg-black/65 px-1.5 py-0.5 text-[11px] font-bold text-accent backdrop-blur-sm">Cover</span>
        )}
        {image.bytes > 0 && (
          <span className="absolute bottom-2 left-2 rounded-md bg-black/65 px-1.5 py-0.5 text-[11px] text-white/90">{formatBytes(image.bytes)}</span>
        )}
      </div>
      <div className="flex items-center justify-between px-1 pt-1">
        <div className="flex">
          <button type="button" className={TOOL} disabled={number === 1} onClick={() => onMove(-1)} aria-label={`Move image ${number} forward`} title="Move forward">
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button type="button" className={TOOL} disabled={number === total} onClick={() => onMove(1)} aria-label={`Move image ${number} back`} title="Move back">
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
        <button type="button" className={TOOL} onClick={onReplace} aria-label={`Replace image ${number}`} title="Replace">
          <RefreshCw className="size-[15px]" aria-hidden />
        </button>
      </div>
      {roles && (
        <div className="flex p-1.5 pb-0" role="radiogroup" aria-label={`What image ${number} is`}>
          {(['result', 'input'] as const).map((role) => (
            <button
              key={role}
              type="button"
              role="radio"
              aria-checked={image.role === role}
              onClick={() => onRole(role)}
              className={cn('h-7 flex-1 rounded-md text-[12px] font-semibold transition-colors', image.role === role ? 'bg-white/10 text-fg' : 'text-muted hover:text-fg')}
            >
              {role === 'result' ? 'Result' : 'Input'}
            </button>
          ))}
        </div>
      )}
      <div className="p-1.5">
        <input
          value={image.alt}
          onChange={(e) => onAlt(e.target.value)}
          maxLength={LIMITS.alt}
          placeholder="What it shows"
          aria-label={`Describe image ${number}, for people who can't see it`}
          className={ALT}
        />
      </div>
    </li>
  )
}
