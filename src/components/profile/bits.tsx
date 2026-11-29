/** Parts of a creator's pass that their card on a prompt's page has too. */
import { ExternalLink } from 'lucide-react'
import type { CSSProperties } from 'react'
import type { BadgeId, MakesShare } from '@/contract/creator'
import { BADGES } from '@/lib/badges'
import { TYPE_BY_ID } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { hostname } from '@/lib/format'
import { MarkPieces } from './Avatar'

/** The profile's links, each by its site's name. */
export function ProfileLinks({ links, className }: { links: readonly string[]; className?: string }) {
  if (!links.length) return null
  return (
    <ul className={cn('flex flex-wrap gap-x-4 gap-y-1', className)}>
      {links.map((link) => (
        <li key={link} className="max-w-full">
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            className="inline-flex max-w-full items-center gap-1 text-[13.5px] text-fg-2 underline-offset-2 transition-colors hover:text-fg hover:underline"
          >
            <span className="truncate">{hostname(link)}</span>
            <ExternalLink className="size-3 shrink-0 text-muted" aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  )
}

/** Orange, paler with each step. What is left of a long list shares the last one. */
const SHADES = ['bg-accent', 'bg-accent/65', 'bg-accent/40', 'bg-accent/20']
const NAMED = SHADES.length - 1

/** `centered`: as on the pass, where it's one of the few things there are. */
export function Makes({ makes, centered, className }: { makes: readonly MakesShare[]; centered?: boolean; className?: string }) {
  const named = makes.slice(0, NAMED).map(({ type, percent }) => ({ label: TYPE_BY_ID[type].label, percent }))
  const rest = 100 - named.reduce((sum, share) => sum + share.percent, 0)
  const shares = rest > 0 ? [...named, { label: 'More', percent: rest }] : named
  return (
    <div className={className}>
      <div aria-hidden className={cn('flex gap-[3px]', centered ? 'h-2' : 'h-1.5')}>
        {shares.map(({ label, percent }, i) => (
          <span key={label} style={{ flexGrow: percent }} className={cn('min-w-1 basis-0 first:rounded-l-full last:rounded-r-full', SHADES[i])} />
        ))}
      </div>
      <dl className={cn('mt-2.5 flex flex-wrap text-[13.5px] leading-snug text-fg-2', centered && 'justify-center')}>
        <dt className="mr-1.5 text-muted">Makes:</dt>
        {shares.map(({ label, percent }) => (
          <dd key={label} className="whitespace-nowrap tabular-nums after:px-1.5 after:text-muted after:content-['·'] last:after:hidden">
            {label} {percent}%
          </dd>
        ))}
      </dl>
    </div>
  )
}

const SIGN_COLORS = { '--main': 'var(--color-accent)', '--second': 'var(--color-peach)' } as CSSProperties
const QUIET_COLORS = { '--main': 'var(--color-line-3)', '--second': 'var(--color-muted)' } as CSSProperties

export function BadgeSign({ badge, quiet, className }: { badge: BadgeId; quiet?: boolean; className?: string }) {
  const { sign, diamond } = BADGES[badge]
  return (
    <span aria-hidden className={cn('grid shrink-0 place-items-center rounded-full border', quiet ? 'border-line-2' : 'border-accent/30 bg-accent/[0.06]', className)}>
      <svg viewBox="4 4 32 32" className="size-[54%]" style={quiet ? QUIET_COLORS : SIGN_COLORS}>
        <MarkPieces pieces={sign} turn={diamond ? 45 : 0} scale={diamond ? 0.9 : 1} />
      </svg>
    </span>
  )
}
