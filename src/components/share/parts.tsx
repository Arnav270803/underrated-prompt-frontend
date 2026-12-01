/** What the two share forms have in common: who may share, the choice between them, and what is there once it's sent. */
import { CircleCheck, Layers, MessageSquareText, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '@/auth/AuthProvider'
import { ProfileForm } from '@/components/auth/ProfileForm'
import { SignInPanel } from '@/components/auth/SignInPanel'
import { Button, buttonClass } from '@/components/ui/Button'
import { Page, Skeleton } from '@/components/ui/misc'
import type { CreatorProfile, DraftImage, ItemKind, PromptImage } from '@/lib/api/types'
import { cn } from '@/lib/cn'
import { AUTH_MODE } from '@/lib/config'
import { useIsAdmin, useMe } from '@/lib/hooks/queries'

/** Signed in, and with a profile: then the form. */
export function ShareGate({ kind, children }: { kind: ItemKind; children: (profile: CreatorProfile) => ReactNode }) {
  const { session } = useAuth()
  const me = useMe()
  if (!session)
    return <SignInPanel title={`Share a ${kind}`} reason={`Sign in with Google to create your profile. Your ${kind} is reviewed before it goes live.`} />

  if (me.isPending) return <ShareSkeleton />

  if (!me.data?.profile)
    return (
      <Page className="mx-auto max-w-xl px-1 py-6">
        <title>Create your profile · Underrated Prompts</title>
        <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-accent">Step 1 of 2</p>
        <h1 className="mt-2 text-[26px] font-semibold tracking-[-0.02em]">First, set up your profile</h1>
        <p className="mt-2 text-[15px] text-muted">This is how people will see you next to your prompts.</p>
        <div className="mt-8 rounded-2xl border border-line bg-card p-6">
          <ProfileForm />
        </div>
      </Page>
    )

  return children(me.data.profile)
}

/** A prompt or a skill: each has a form of its own. */
export function KindTabs({ kind }: { kind: ItemKind }) {
  return (
    <nav aria-label="What to share" className="mt-5 inline-flex rounded-full border border-line-2 p-1">
      {(
        [
          ['prompt', '/share', 'Prompt', MessageSquareText],
          ['skill', '/share/skill', 'Skill', Layers],
        ] as const
      ).map(([id, to, label, Icon]) => (
        <Link
          key={id}
          to={to}
          replace
          aria-current={kind === id ? 'page' : undefined}
          className={cn(
            'inline-flex h-9 items-center gap-2 rounded-full px-4 text-[14px] font-semibold transition-colors',
            kind === id ? 'bg-pill text-fg' : 'text-muted hover:text-fg',
          )}
        >
          <Icon className={cn('size-4', kind === id && 'text-accent')} aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  )
}

export function Section({ number, title, description, children }: { number: number; title: string; description?: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-6">
      <legend className="mb-6 flex items-center gap-3">
        <span className="grid size-7 place-items-center rounded-full bg-white/[0.07] text-[13px] font-bold text-fg">{number}</span>
        <span className="text-[18px] font-semibold tracking-[-0.01em]">{title}</span>
      </legend>
      {description && <p className="-mt-3 text-[14px] text-muted">{description}</p>}
      {children}
    </fieldset>
  )
}

/** Sent: what happens now, and the card as it will look. */
export function Submitted({ kind, edited, card, onAnother }: { kind: ItemKind; edited: boolean; card: ReactNode; onAnother: () => void }) {
  const { isAdmin } = useIsAdmin()
  const navigate = useNavigate()
  return (
    <Page className="mx-auto max-w-lg px-1 py-12 text-center">
      <title>Submitted · Underrated Prompts</title>
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-success/15 text-success">
        <CircleCheck className="size-7" aria-hidden />
      </span>
      <h1 className="mt-6 text-[26px] font-semibold tracking-[-0.02em]">{edited ? 'Sent back for review' : 'Submitted for review'}</h1>
      <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-muted">
        Every {kind} is checked by a person before it goes live. You can follow it on your profile, where only you see it.
      </p>
      <div className={cn('mx-auto mt-8 text-left', kind === 'prompt' ? 'w-[277px]' : 'w-[300px]')}>{card}</div>
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        <Link to="/profile" className={buttonClass('primary')}>
          View it on my profile
        </Link>
        {!edited && (
          <Button variant="secondary" onClick={onAnother}>
            Share another
          </Button>
        )}
      </div>
      {isAdmin && (
        <p className="mt-8 inline-flex items-center gap-2 rounded-xl border border-line bg-card px-4 py-3 text-[13.5px] text-muted">
          <ShieldCheck className="size-4 text-accent" aria-hidden />
          {AUTH_MODE === 'mock' ? 'Demo: you’re also the admin.' : 'You’re the admin.'}{' '}
          <button type="button" onClick={() => navigate('/admin')} className="font-semibold text-fg underline-offset-2 hover:underline">
            Review it now
          </button>
        </p>
      )}
    </Page>
  )
}

/** What can't be edited: published, somebody else's, or gone. */
export function CantEdit({ kind }: { kind: ItemKind }) {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <p className="text-[16px] font-semibold">This submission can&apos;t be edited</p>
      <p className="mt-2 text-[14px] text-muted">Published {kind}s are locked. You can withdraw it and share a new version.</p>
      <Link to="/profile" className={buttonClass('secondary', 'md', 'mt-6')}>
        Back to your profile
      </Link>
    </div>
  )
}

export function ShareSkeleton() {
  return (
    <div className="mx-auto max-w-[1180px] space-y-4 px-1 pt-2">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-5 w-96 max-w-full" />
      <Skeleton className="mt-6 h-[420px] max-w-3xl rounded-2xl" />
    </div>
  )
}

/** The images something has already, as the form holds them. */
export const toDraftImages = (images: readonly PromptImage[] = []): DraftImage[] =>
  images.map((img, i) => ({ ...img, id: `existing-${img.id ?? i}`, serverId: img.id, bytes: 0 }))
