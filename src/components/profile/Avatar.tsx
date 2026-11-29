import { memo, useState } from 'react'
import { avatarMark, type MarkPiece } from '@/lib/avatar-mark'
import { cn } from '@/lib/cn'

/** Pieces in their places on the mark's 40 × 40 grid. */
export function MarkPieces({ pieces, turn = 0, scale = 1 }: { pieces: readonly MarkPiece[]; turn?: number; scale?: number }) {
  return (
    <g transform={turn || scale !== 1 ? `translate(20 20) rotate(${turn}) scale(${scale}) translate(-20 -20)` : undefined}>
      {pieces.map(({ path, transform, second }, i) => (
        <path key={i} d={path} transform={transform} fillRule="evenodd" className={second ? 'fill-[var(--second)]' : 'fill-[var(--main)]'} />
      ))}
    </g>
  )
}

const Mark = memo(function Mark({ handle }: { handle: string }) {
  const { tile, main, second, turn, scale, pieces } = avatarMark(handle)
  return (
    <svg viewBox="0 0 40 40" className="size-full" style={{ '--main': main, '--second': second } as React.CSSProperties}>
      <rect width="40" height="40" fill={tile} />
      <MarkPieces pieces={pieces} turn={turn} scale={scale} />
    </svg>
  )
})

/**
 * A creator's picture, or (without one, or if it can't be loaded) the mark made from their handle. Decoration: their
 * name is always next to it.
 */
export function Avatar({ handle, src, size = 40, className }: { handle: string; src?: string | null; size?: number; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null)
  return (
    <span
      aria-hidden
      className={cn(
        "relative block shrink-0 overflow-hidden rounded-[22%] bg-ink after:absolute after:inset-0 after:rounded-[inherit] after:ring-1 after:ring-inset after:ring-white/[0.09] after:content-['']",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {src && src !== broken ? (
        <img
          src={src}
          alt=""
          width={size}
          height={size}
          decoding="async"
          draggable={false}
          onError={() => setBroken(src)}
          className="size-full object-cover"
        />
      ) : (
        <Mark handle={handle} />
      )}
    </span>
  )
}
