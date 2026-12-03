/**
 * The provenance tag: a small paper luggage tag on a string, beside what a prompt or a skill does. Its front has the faces
 * of whoever wrote it and its number; turned over (a click, a tap, Enter or Space), its back has the whole story: who wrote
 * it, where it was published, who brought it here, what differs, and the licence with its notice.
 *
 * What it says comes from src/lib/provenance.ts; how it looks and turns is in src/index.css ("The provenance tag").
 */
import { ArrowUpRight, ChevronDown, RotateCcw } from 'lucide-react'
import { Fragment, type KeyboardEvent, type MouseEvent, type ReactNode, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router'
import type { CreatorPage } from '@/lib/api/types'
import { cn } from '@/lib/cn'
import { formatDate, timeAgo } from '@/lib/format'
import { type Face, type Person, provenance, type Published, type TagBack, type TagFront, type TagSource } from '@/lib/provenance'

interface Size {
  width: number
  height: number
}

const sameSize = (a: Size | undefined, b: Size) => a?.width === b.width && a.height === b.height
const sizeOf = (element: HTMLElement): Size => ({ width: element.offsetWidth, height: element.offsetHeight })

/** `creator`: the page of whoever posted their own work, once it has been read (their name, picture and facts). */
export function ProvenanceTag({ item, creator, className }: { item: TagSource; creator?: CreatorPage; className?: string }) {
  const tag = useMemo(() => provenance(item, creator), [item, creator])
  const [turned, setTurned] = useState(false)
  const [sizes, setSizes] = useState<{ front?: Size; back?: Size }>({})
  const front = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLDivElement>(null)
  const frontButton = useRef<HTMLButtonElement>(null)
  const backPaper = useRef<HTMLDivElement>(null)
  const backId = useId()

  // Each side is as big as what is on it. The stage takes the size of the side that is up, so what follows moves with it.
  useLayoutEffect(() => {
    const [frontSide, backSide] = [front.current, back.current]
    if (!frontSide || !backSide) return
    const measure = () => {
      const [f, b] = [sizeOf(frontSide), sizeOf(backSide)]
      // (Not laid out: a browser without layout, or hidden. The front stays where it is, in the flow.)
      if (!f.width || !b.width) return
      setSizes((now) => (sameSize(now.front, f) && sameSize(now.back, b) ? now : { front: f, back: b }))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(frontSide)
    observer.observe(backSide)
    return () => observer.disconnect()
  }, [])

  /** Turns it over. Whatever was pressed goes away with its side, so the focus goes to the side that comes up. */
  function turn(over: boolean) {
    flushSync(() => setTurned(over))
    ;(over ? backPaper : frontButton).current?.focus({ preventScroll: true })
  }

  // A click on the back's paper (not on a link, a button or the notice, and not the end of selecting text) turns it back.
  function clickBack(event: MouseEvent<HTMLDivElement>) {
    if ((event.target as Element).closest('a, button, [data-notice]')) return
    if (window.getSelection()?.toString()) return
    turn(false)
  }
  function keyBack(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    turn(false)
  }

  const up = turned ? sizes.back : sizes.front
  return (
    <div className={cn('prov', className)} data-side={turned ? 'back' : 'front'} data-measured={up ? '' : undefined}>
      <div className="prov-stage" style={up && { width: up.width, height: up.height }}>
        <div className="prov-card">
          <div ref={front} className="prov-side prov-side--front" inert={turned}>
            <button ref={frontButton} type="button" className="prov-hit" aria-expanded={turned} aria-controls={backId} onClick={() => turn(true)}>
              <span className="prov-paper prov-paper--front">
                <span aria-hidden className="prov-sheet" />
                <Faces faces={tag.front.faces} more={tag.front.more} />
                <TagNumber front={tag.front} />
                <TagString />
              </span>{' '}
              <span className="prov-hint">flip for provenance</span>
            </button>
          </div>

          <div ref={back} className="prov-side prov-side--back" inert={!turned} onKeyDown={keyBack}>
            <div ref={backPaper} id={backId} role="group" aria-label="Provenance" tabIndex={-1} className="prov-paper prov-paper--back" onClick={clickBack}>
              <span aria-hidden className="prov-sheet" />
              <span aria-hidden className="prov-eyelet-room" />
              <Back back={tag.back} />
              <TagString />
            </div>
            <button type="button" className="prov-hint prov-hint--back" aria-expanded={turned} aria-controls={backId} onClick={() => turn(false)}>
              <RotateCcw className="size-3" aria-hidden />
              flip back
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- the front */

/** "No. E9vDHtzyTP · MIT": on one line where it fits, else broken after the dot. */
function TagNumber({ front: { number, license } }: { front: TagFront }) {
  return (
    <span className="prov-number">
      <span>{license ? `${number} ·` : number}</span>
      {license && (
        <>
          {' '}
          <span>{license}</span>
        </>
      )}
    </span>
  )
}

/** Overlapping, the first on top. */
function Faces({ faces, more }: { faces: Face[]; more: number }) {
  return (
    <span className="prov-faces" aria-hidden>
      {faces.map((face, i) => (
        <FaceCircle key={`${face.name}-${i}`} face={face} />
      ))}
      {more > 0 && <span className="prov-avatar prov-avatar--more">+{more}</span>}
    </span>
  )
}

/** Their picture, or their initials if there is none or it doesn't load. */
function FaceCircle({ face }: { face: Face }) {
  const [broken, setBroken] = useState(false)
  if (face.src && !broken)
    return (
      <img
        src={face.src}
        alt=""
        title={face.name}
        width={64}
        height={64}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        draggable={false}
        onError={() => setBroken(true)}
        className="prov-avatar"
      />
    )
  return (
    <span title={face.name} className="prov-avatar prov-avatar--initials" data-tone={face.tone}>
      {face.initials}
    </span>
  )
}

/**
 * Through the hole, round the end of the tag, and up. (It stays within the tag's width: a turned card counts everything in
 * it as wider than it is, and the string must never make the page scroll sideways.)
 */
function TagString() {
  return (
    <svg className="prov-string" viewBox="0 0 30 64" width="30" height="64" aria-hidden focusable="false">
      <path className="prov-string-behind" d="M28.6 55C27.6 45 23 34 16.5 26" />
      <path d="M5 60C6 47 10 36 16.5 26" />
      <path className="prov-string-tail" d="M16.5 26C18.5 18 20.5 9 22 1" />
      <ellipse cx="16.5" cy="26" rx="2.4" ry="1.8" />
    </svg>
  )
}

/* ---------------------------------------------------------------- the back */

function Back({ back }: { back: TagBack }) {
  const { written, published, poster, note, sourceUrl, license, notice } = back
  const [open, setOpen] = useState(false)
  const noticeId = useId()
  return (
    <>
      <ol className="prov-steps">
        {written && (
          <li className="prov-step">
            Written by <People people={written} />
          </li>
        )}
        {published && (
          <li className="prov-step">
            <PublishedIn published={published} />
          </li>
        )}
        <li className="prov-step">
          {poster.verb}{' '}
          <Link to={`/u/${poster.handle}`} className="prov-link">
            {poster.name}
          </Link>{' '}
          <span className="prov-quiet">@{poster.handle}</span>
          <span className="prov-quiet"> · </span>
          <time dateTime={poster.at} title={formatDate(poster.at)} className="whitespace-nowrap">
            {timeAgo(poster.at)}
          </time>
        </li>
      </ol>
      {note && <p className="prov-note">{note}</p>}
      {(sourceUrl || license || notice) && (
        <p className="prov-links">
          {sourceUrl && <Away href={sourceUrl}>View source</Away>}
          {license && (license.url ? <Away href={license.url}>{license.label}</Away> : <span className="prov-quiet">{license.label}</span>)}
          {notice && (
            <button type="button" aria-expanded={open} aria-controls={noticeId} onClick={() => setOpen(!open)} className="prov-more">
              Licence notice
              <ChevronDown className={cn('size-3.5 transition-transform duration-200', open && 'rotate-180')} aria-hidden />
            </button>
          )}
        </p>
      )}
      {/* (Always in the page: it has to be kept with what it is about.) */}
      {notice && (
        <div id={noticeId} hidden={!open} role="group" aria-label="Licence notice" tabIndex={0} data-notice className="prov-notice">
          {notice}
        </div>
      )}
    </>
  )
}

/** "@a, @b and @c", each to their page. */
function People({ people }: { people: Person[] }) {
  return people.map((person, i) => (
    <Fragment key={`${person.label}-${i}`}>
      {i > 0 && (i === people.length - 1 ? ' and ' : ', ')}
      {person.url ? (
        <a href={person.url} target="_blank" rel="noopener noreferrer" className="prov-link">
          {person.label}
        </a>
      ) : (
        person.label
      )}
    </Fragment>
  ))
}

/** "Published in owner/repo on GitHub · path/to/file.md @ 77d64de", or "Published on example.org". */
function PublishedIn({ published: { where, whereUrl, site, path, ref, url } }: { published: Published }) {
  return (
    <>
      {site ? 'Published in ' : 'Published on '}
      <a href={whereUrl} target="_blank" rel="noopener noreferrer" className="prov-link">
        {site ? <Slashed text={where} /> : where}
      </a>
      {site && <> on {site}</>}
      {path ? (
        <>
          <span className="prov-quiet"> · </span>
          <a href={url} target="_blank" rel="noopener noreferrer" className="prov-link">
            <Path path={path} />
            {ref && <span className="whitespace-nowrap"> @ {ref}</span>}
          </a>
        </>
      ) : (
        ref && (
          <>
            {' '}
            <a href={url} target="_blank" rel="noopener noreferrer" className="prov-link whitespace-nowrap">
              @ {ref}
            </a>
          </>
        )
      )}
    </>
  )
}

/** A path breaks after a slash; its folders are quieter than its file. */
function Path({ path }: { path: string }) {
  const cut = path.lastIndexOf('/') + 1
  return (
    <>
      {cut > 0 && (
        <span className="prov-folders">
          <Slashed text={path.slice(0, cut)} />
        </span>
      )}
      {path.slice(cut)}
    </>
  )
}

/** "a/b/c" that breaks after a slash, and inside a part only if it is too long for a phone's line. */
function Slashed({ text }: { text: string }) {
  const parts = text.split('/')
  const pieces = parts.map((part, i) => (
    <Fragment key={i}>
      {i > 0 && (
        <>
          /<wbr className="whitespace-normal" />
        </>
      )}
      {part}
    </Fragment>
  ))
  return Math.max(...parts.map((part) => part.length)) <= 28 ? <span className="whitespace-nowrap">{pieces}</span> : pieces
}

function Away({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="prov-link prov-away">
      {children}
      <ArrowUpRight className="size-3.5" aria-hidden />
    </a>
  )
}
