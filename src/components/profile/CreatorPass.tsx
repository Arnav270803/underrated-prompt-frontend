import { Camera, Check, Eye, Link2, type LucideIcon, RotateCw, UserCheck } from 'lucide-react'
import { type CSSProperties, type MouseEvent, type ReactNode, type Ref, useEffect, useRef, useState } from 'react'
import { LogoMark } from '@/components/brand/Logo'
import { useToast } from '@/components/ui/Toast'
import { BADGE_IDS, type BadgeId, type CreatorSummary, MAX_BADGES } from '@/contract/creator'
import type { CreatorProfile } from '@/lib/api/types'
import { avatarMark } from '@/lib/avatar-mark'
import { BADGES } from '@/lib/badges'
import { copyText } from '@/lib/clipboard'
import { cn } from '@/lib/cn'
import { formatCompact, formatMonth, formatNumber } from '@/lib/format'
import { Avatar, MarkPieces } from './Avatar'
import { BadgeSign, Makes, ProfileLinks } from './bits'

/**
 * A creator's pass: a card on an orange strap. The front says who they are and what they make; the back says how they
 * earned their badges. `onPhoto`: it's your own, and this opens the picture dialog. `tools` go under the card.
 */
export function CreatorPass({
  profile,
  summary,
  onPhoto,
  tools,
}: {
  profile: CreatorProfile
  summary: CreatorSummary
  onPhoto?: () => void
  tools?: ReactNode
}) {
  const [flipped, setFlipped] = useState(false)
  const buttons = useRef<{ front: HTMLButtonElement | null; back: HTMLButtonElement | null }>({ front: null, back: null })
  const byButton = useRef(false)
  const flip = () => setFlipped((now) => !now)
  const flipByButton = () => {
    byButton.current = true
    flip()
  }
  // The button that was pressed is on the face nobody can reach now: the focus goes to the other one's.
  useEffect(() => {
    if (byButton.current) buttons.current[flipped ? 'back' : 'front']?.focus({ preventScroll: true })
    byButton.current = false
  }, [flipped])
  // Anywhere on the card turns it over, except on what does something else (or while text is being selected).
  const onCard = (event: MouseEvent) => {
    if ((event.target as Element).closest('a, button') || window.getSelection()?.toString()) return
    flip()
  }

  return (
    <div className="relative mx-auto w-full max-w-[400px] pt-11 lg:max-w-none">
      <Strap />
      <div className="perspective-[1500px]">
        <div
          onClick={onCard}
          className={cn('grid cursor-pointer transform-3d motion-safe:transition-transform motion-safe:duration-[650ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]', flipped && 'rotate-y-180')}
        >
          <Face hidden={flipped}>
            <Front profile={profile} summary={summary} onPhoto={onPhoto} />
            <FlipButton ref={(button) => void (buttons.current.front = button)} label="Tap to flip" onClick={flipByButton} />
          </Face>
          <Face hidden={!flipped} className="rotate-y-180">
            <Back profile={profile} earned={summary.badges} own={Boolean(onPhoto)} />
            <FlipButton ref={(button) => void (buttons.current.back = button)} label="Back to the front" onClick={flipByButton} />
          </Face>
        </div>
      </div>
      {tools && <div className="mt-4 flex flex-wrap justify-center gap-2">{tools}</div>}
    </div>
  )
}

/** Comes from under the top bar and goes into the slot. (The card turns around it.) */
function Strap() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -top-2.5 left-1/2 z-10 h-[84px] w-[46px] -translate-x-1/2 bg-linear-to-b from-accent to-accent-2 shadow-[0_6px_14px_-8px_rgb(0_0_0/0.8)]"
    >
      {/* Stitching along both edges, and the shade where it goes in. */}
      <span className="absolute inset-y-0 left-[5px] border-l border-dashed border-accent-ink/25" />
      <span className="absolute inset-y-0 right-[5px] border-r border-dashed border-accent-ink/25" />
      <span className="absolute inset-x-0 bottom-0 h-5 bg-linear-to-b from-transparent to-black/45" />
    </div>
  )
}

function Face({ hidden, className, children }: { hidden: boolean; className?: string; children: ReactNode }) {
  return (
    <div
      inert={hidden}
      className={cn(
        'flex min-w-0 flex-col rounded-[24px] border border-accent/30 bg-linear-to-b from-raised to-card px-5 pb-3 pt-[18px] backface-hidden [grid-area:1/1] xl:px-6',
        className,
      )}
    >
      <span aria-hidden className="mx-auto block h-[25px] w-[94px] shrink-0 rounded-full border border-line-3 bg-ink shadow-[inset_0_2px_5px_rgb(0_0_0/0.7)]" />
      {children}
    </div>
  )
}

function FlipButton({ ref, label, onClick }: { ref: Ref<HTMLButtonElement>; label: string; onClick: () => void }) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className="mx-auto mt-auto flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] text-muted transition-colors hover:text-fg"
    >
      <RotateCw className="size-3.5" aria-hidden />
      {label}
    </button>
  )
}

/* ---------------------------------------------------------------- the front */

function Front({
  profile,
  summary: { totals, makes, badges },
  onPhoto,
}: {
  profile: CreatorProfile
  summary: CreatorSummary
  onPhoto?: () => void
}) {
  const name = profile.displayName
  return (
    <>
      <div className="relative mx-auto mt-6 w-fit">
        <Avatar handle={profile.handle} src={profile.avatarUrl} size={148} className="shadow-[0_14px_30px_-18px_rgb(0_0_0/0.9)]" />
        {onPhoto && (
          <button
            type="button"
            onClick={onPhoto}
            aria-label={profile.avatarUrl ? 'Change your photo' : 'Add a photo'}
            title={profile.avatarUrl ? 'Change your photo' : 'Add a photo'}
            className="absolute -bottom-2 -right-2 grid size-10 place-items-center rounded-full border border-line-3 bg-pill text-fg transition-colors hover:bg-pill-2"
          >
            <Camera className="size-[18px]" aria-hidden />
          </button>
        )}
      </div>

      <h1 className={cn('mt-4 break-words text-center font-bold leading-[1.12] tracking-[-0.02em] text-balance', name.length > 22 ? 'text-[22px]' : name.length > 13 ? 'text-[28px]' : 'text-[36px]')}>
        {name}
      </h1>
      <p className="mt-1 break-all text-center text-[16px] text-muted">@{profile.handle}</p>
      {profile.bio && <p className="mt-3 break-words text-center text-[15px] leading-relaxed text-fg text-balance">{profile.bio}</p>}
      <p className="mt-1.5 text-center text-[13.5px] text-muted">Creator since {formatMonth(profile.joinedAt)}</p>
      <ProfileLinks links={profile.links} className="mt-3 justify-center" />

      {makes.length > 0 && <Makes makes={makes} centered className="mt-5" />}
      {badges.length > 0 ? <BadgeRow badges={badges} /> : onPhoto && <NoBadges />}

      <div className="mt-5 border-t border-line pt-4">
        <dl className="grid grid-cols-2 text-center">
          <BigStat icon={Eye} label="Impressions" value={totals.impressions} />
          <BigStat icon={UserCheck} label="People used" value={totals.used} className="border-l border-line" />
        </dl>
        <dl className="mt-3 flex flex-wrap justify-center gap-y-1 text-[14px] text-muted">
          {(
            [
              ['Prompts', totals.prompts],
              ['Likes', totals.likes],
              ['Copies', totals.copies],
            ] as const
          ).map(([label, value]) => (
            <div key={label} title={`${label}: ${formatNumber(value)}`} className="flex items-baseline before:px-2 before:content-['·'] first:before:hidden">
              <dt>{label}</dt>
              <dd className="ml-1.5 font-semibold tabular-nums text-fg">{formatCompact(value)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  )
}

function BigStat({ icon: Icon, label, value, className }: { icon: LucideIcon; label: string; value: number; className?: string }) {
  return (
    <div title={`${label}: ${formatNumber(value)}`} className={cn('flex flex-col px-2', className)}>
      <dt className="order-last mt-0.5 flex items-center justify-center gap-1.5 text-[12.5px] text-muted">
        <Icon className="size-3.5" strokeWidth={2} aria-hidden />
        {label}
      </dt>
      <dd className="text-[24px] font-semibold leading-tight tracking-[-0.01em] tabular-nums">{formatCompact(value)}</dd>
    </div>
  )
}

/* ---------------------------------------------------------------- badges */

function BadgeRow({ badges }: { badges: readonly BadgeId[] }) {
  return (
    <ul aria-label="Badges" className="mt-5 grid auto-cols-fr grid-flow-col gap-1.5">
      {badges.map((badge) => (
        <li key={badge} title={BADGES[badge].how} className="flex min-w-0 flex-col items-center gap-2 text-center">
          <BadgeSign badge={badge} className="size-[54px]" />
          <span className="text-[13px] leading-tight text-fg">{BADGES[badge].label}</span>
        </li>
      ))}
    </ul>
  )
}

/** On your own pass, where the badges will go. */
function NoBadges() {
  return (
    <div className="mt-5 text-center">
      <div aria-hidden className="flex justify-center gap-9">
        {Array.from({ length: MAX_BADGES }, (_, i) => (
          <span key={i} className="size-[54px] rounded-full border border-dashed border-line-3" />
        ))}
      </div>
      <p className="mt-2.5 text-[13px] leading-snug text-muted">Your badges go here. Flip the pass to see how to earn them.</p>
    </div>
  )
}

/* ---------------------------------------------------------------- the back */

function Back({ profile, earned, own }: { profile: CreatorProfile; earned: readonly BadgeId[]; own: boolean }) {
  // On your own pass, the ones still to earn, too.
  const shown = own ? [...earned, ...BADGE_IDS.filter((id) => !earned.includes(id))] : earned
  return (
    <div className="flex min-h-0 flex-1 flex-col pb-3">
      <div className="mt-6 flex items-center justify-center gap-2.5">
        <LogoMark className="size-7" />
        <p className="text-[15px] font-semibold">Creator pass</p>
      </div>
      <p className="mt-1 break-all text-center text-[13.5px] text-muted">@{profile.handle}</p>

      <h2 className="mt-5 text-[14px] font-semibold">{own ? 'Badges' : 'How they earned their badges'}</h2>
      {shown.length ? (
        <ul className="mt-3 space-y-3">
          {shown.map((badge) => {
            const has = earned.includes(badge)
            return (
              <li key={badge} className="flex items-start gap-3">
                <BadgeSign badge={badge} quiet={!has} className="size-9" />
                <p className="min-w-0 text-[13px] leading-snug text-muted">
                  <span className={cn('block text-[13.5px] font-semibold', has ? 'text-fg' : 'text-fg-2')}>
                    {BADGES[badge].label}
                    {own && has && (
                      <span className="ml-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-success">
                        <Check className="size-3" strokeWidth={3} aria-hidden /> On your pass
                      </span>
                    )}
                  </span>
                  {BADGES[badge].how}.
                </p>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted">None yet. They come with the prompts.</p>
      )}

      {/* Their mark, whether or not a photo took its place on the front, in whatever room is left. */}
      <div aria-hidden className="relative my-4 min-h-0 flex-1">
        <QuietMark handle={profile.handle} className="absolute inset-0 m-auto size-full max-h-[190px] max-w-[190px]" />
      </div>

      <CopyLinkButton handle={profile.handle} />
    </div>
  )
}

const PRESSED_COLORS = { '--main': 'var(--color-line)', '--second': 'var(--color-line-2)' } as CSSProperties

/** A creator's mark, pressed into the card. */
function QuietMark({ handle, className }: { handle: string; className?: string }) {
  const { pieces, turn, scale } = avatarMark(handle)
  return (
    <svg viewBox="4 4 32 32" className={className} style={PRESSED_COLORS}>
      <MarkPieces pieces={pieces} turn={turn} scale={scale} />
    </svg>
  )
}

function CopyLinkButton({ handle }: { handle: string }) {
  const toast = useToast()
  return (
    <button
      type="button"
      onClick={async () => {
        const copied = await copyText(`${window.location.origin}/u/${handle}`)
        toast(copied ? { title: 'Link copied', tone: 'info' } : { title: "Couldn't copy the link", tone: 'error' })
      }}
      className="flex h-10 w-full items-center justify-center gap-2 rounded-[10px] border border-accent/60 text-[14px] font-medium text-fg transition-colors hover:border-accent hover:bg-accent/[0.08]"
    >
      <Link2 className="size-4" aria-hidden />
      Copy link to this pass
    </button>
  )
}

/** While the pass is loading. */
export function PassSkeleton() {
  return (
    <div className="relative mx-auto w-full max-w-[400px] pt-11 lg:max-w-none" aria-hidden>
      <Strap />
      <div className="flex flex-col items-center rounded-[24px] border border-line bg-card px-6 pb-6 pt-[18px]">
        <span className="block h-[25px] w-[94px] rounded-full border border-line-3 bg-ink" />
        <div className="mt-6 size-[148px] animate-pulse rounded-[22%] bg-white/[0.05]" />
        <div className="mt-5 h-8 w-40 animate-pulse rounded-lg bg-white/[0.06]" />
        <div className="mt-3 h-4 w-28 animate-pulse rounded bg-white/[0.05]" />
        <div className="mt-5 h-4 w-56 animate-pulse rounded bg-white/[0.05]" />
        <div className="mt-8 h-2 w-full animate-pulse rounded-full bg-white/[0.05]" />
        <div className="mt-6 flex w-full justify-around">
          {[0, 1, 2].map((i) => (
            <div key={i} className="size-[54px] animate-pulse rounded-full bg-white/[0.05]" />
          ))}
        </div>
        <div className="mt-8 h-12 w-full animate-pulse rounded-lg bg-white/[0.04]" />
      </div>
    </div>
  )
}

/** The pass beside the prompts; on phones and small windows, above them. */
export function PassLayout({ pass, children }: { pass: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-x-8 gap-y-8 lg:grid-cols-[306px_minmax(0,1fr)] xl:grid-cols-[346px_minmax(0,1fr)] xl:gap-x-10">
      {/* It stays while the prompts scroll by, where the window is tall enough to show all of it. */}
      <div className="min-w-0 lg:self-start lg:[@media(min-height:900px)]:sticky lg:[@media(min-height:900px)]:top-[75px]">{pass}</div>
      <div className="min-w-0 lg:pt-11">{children}</div>
    </div>
  )
}
