import { ArrowLeft, ExternalLink, EyeOff, LogOut, Pencil, Plus, ShieldCheck, Sparkles, UserPen } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '@/auth/AuthProvider'
import { ProfileForm } from '@/components/auth/ProfileForm'
import { SignInPanel } from '@/components/auth/SignInPanel'
import { DeleteItemButton } from '@/components/item/DeleteItem'
import { AvatarDialog } from '@/components/profile/AvatarDialog'
import { CreatorPass } from '@/components/profile/CreatorPass'
import { PassLayout } from '@/components/profile/PassLayout'
import { MiniThumb, StatusBadge } from '@/components/prompt/bits'
import { PromptCard } from '@/components/prompt/PromptCard'
import { NARROW_GRID, PromptGridSkeleton } from '@/components/prompt/PromptGridSkeleton'
import { StatsToggle } from '@/components/prompt/stats'
import { ProfileSkeleton } from '@/components/skeletons'
import { SkillCard } from '@/components/skill/SkillCard'
import { Button, buttonClass } from '@/components/ui/Button'
import { EmptyState, Page } from '@/components/ui/misc'
import { BoneLine, Loading } from '@/components/ui/skeleton'
import type { CreatorProfile, SkillSubmission, Submission } from '@/lib/api/types'
import { summarize } from '@/lib/creator'
import { timeAgo } from '@/lib/format'
import { useMe, useMySkills, useMySubmissions } from '@/lib/hooks/queries'

export default function ProfilePage() {
  const { session } = useAuth()
  const me = useMe()

  if (!session) return <SignInPanel />

  if (me.isPending) return <ProfileSkeleton cards={3} />

  if (!me.data?.profile)
    return (
      <Page className="mx-auto max-w-xl px-1 py-6">
        <title>Create your profile · Underrated Prompts</title>
        <h1 className="text-[26px] font-semibold tracking-[-0.02em]">Set up your profile</h1>
        <p className="mt-2 text-[15px] text-muted">This is how people will see you next to your prompts. You can add a photo after.</p>
        <div className="mt-8 rounded-2xl border border-line bg-card p-6">
          <ProfileForm />
        </div>
      </Page>
    )

  return <OwnProfile profile={me.data.profile} isAdmin={me.data.isAdmin === true} />
}

/** Your pass, as everyone sees it, and everything you've shared, with what only you see. */
function OwnProfile({ profile, isAdmin }: { profile: CreatorProfile; isAdmin: boolean }) {
  const { signOut } = useAuth()
  const submissions = useMySubmissions()
  const skills = useMySkills()
  const [params, setParams] = useSearchParams()
  const [choosingPhoto, setChoosingPhoto] = useState(false)
  const editing = params.get('tab') === 'edit'
  const list = submissions.data
  // The same rules as on the public pass, over your approved prompts as the server has them right now.
  const published = useMemo(() => (list ?? []).filter((s) => s.status === 'published'), [list])
  const summary = useMemo(() => summarize(published), [published])
  const onSite = published.length > 0 || skills.data?.some((s) => s.status === 'published')

  const doneEditing = () => setParams({}, { replace: true })
  return (
    <Page className="px-1">
      <title>Your profile · Underrated Prompts</title>
      <PassLayout
        pass={
          <CreatorPass
            profile={profile}
            summary={summary}
            onPhoto={() => setChoosingPhoto(true)}
            tools={
              <>
                {!editing && (
                  <Link to="/profile?tab=edit" className={buttonClass('secondary', 'sm')}>
                    <UserPen className="size-4" aria-hidden /> Edit profile
                  </Link>
                )}
                {onSite && (
                  <Link to={`/u/${profile.handle}`} className={buttonClass('outline', 'sm')}>
                    <ExternalLink className="size-4" aria-hidden /> Public page
                  </Link>
                )}
                {isAdmin && (
                  <Link to="/admin" className={buttonClass('outline', 'sm')}>
                    <ShieldCheck className="size-4" aria-hidden /> Review queue
                  </Link>
                )}
                <Button variant="ghost" size="sm" onClick={signOut}>
                  <LogOut className="size-4" aria-hidden /> Sign out
                </Button>
              </>
            }
          />
        }
      >
        {editing ? (
          <section aria-labelledby="edit-profile" className="max-w-xl">
            <button type="button" onClick={doneEditing} className="mb-3 inline-flex items-center gap-2 rounded-lg py-1 text-[14px] font-medium text-muted transition-colors hover:text-fg">
              <ArrowLeft className="size-4" aria-hidden /> Your prompts
            </button>
            <h2 id="edit-profile" className="text-[26px] font-semibold tracking-[-0.02em]">
              Edit profile
            </h2>
            <div className="mt-4 rounded-2xl border border-line bg-card p-5 sm:p-6">
              <ProfileForm existing={profile} onDone={doneEditing} />
            </div>
          </section>
        ) : !list ? (
          submissions.isError ? (
            <EmptyState
              icon={EyeOff}
              title="Couldn't load your prompts"
              action={
                <Button variant="secondary" onClick={() => void submissions.refetch()}>
                  Try again
                </Button>
              }
            >
              Check your connection and try again.
            </EmptyState>
          ) : (
            <Loading label="Loading your prompts">
              <BoneLine className="mb-4 h-[39px]" bone="h-6 w-32" />
              <PromptGridSkeleton count={3} narrow />
            </Loading>
          )
        ) : (
          <OwnPrompts submissions={list} published={published} skills={skills.data ?? []} />
        )}
      </PassLayout>
      <AvatarDialog open={choosingPhoto} onClose={() => setChoosingPhoto(false)} profile={profile} />
    </Page>
  )
}

/** What the rows and buttons below need to know of a prompt or a skill. */
type OwnItem = { kind: 'prompt'; title: string; item: Submission } | { kind: 'skill'; title: string; item: SkillSubmission }

const promptItem = (item: Submission): OwnItem => ({ kind: 'prompt', title: item.title, item })
const skillItem = (item: SkillSubmission): OwnItem => ({ kind: 'skill', title: item.name, item })

function OwnPrompts({ submissions, published, skills }: { submissions: Submission[]; published: Submission[]; skills: SkillSubmission[] }) {
  const publishedSkills = skills.filter((s) => s.status === 'published')
  const hidden = [...submissions.map(promptItem), ...skills.map(skillItem)]
    .filter(({ item }) => item.status !== 'published')
    .sort((a, b) => Date.parse(b.item.updatedAt) - Date.parse(a.item.updatedAt))
  const top = useRef<HTMLDivElement>(null)
  // (The button that was pressed is gone, and the focus with it.)
  const onDeleted = () => top.current?.focus({ preventScroll: true })
  if (!submissions.length && !skills.length)
    return (
      <EmptyState
        icon={Sparkles}
        title="You haven't shared anything yet"
        action={
          <Link to="/share" className={buttonClass('primary')}>
            <Plus className="size-4" aria-hidden /> Share a prompt
          </Link>
        }
      >
        Everything is reviewed before it goes live. Until then it shows here, for you alone.
      </EmptyState>
    )

  return (
    <div ref={top} tabIndex={-1} className="space-y-9 outline-none">
      {hidden.length > 0 && (
        <section aria-labelledby="own-hidden">
          <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 id="own-hidden" className="text-[18px] font-semibold tracking-[-0.01em]">
              Not on the site
            </h2>
            <p className="inline-flex items-center gap-1.5 text-[13px] text-muted">
              <EyeOff className="size-3.5" aria-hidden /> Only you see these
            </p>
          </div>
          <ul className="space-y-3">
            {hidden.map((own) => (
              <HiddenRow key={own.item.id} own={own} onDeleted={onDeleted} />
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="own-prompts">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="own-prompts" className="text-[26px] font-semibold tracking-[-0.02em]">
            Prompts
          </h2>
          {published.length > 0 && <StatsToggle />}
        </div>
        {published.length ? (
          <ul className={NARROW_GRID}>
            {published.map((s, i) => (
              <li key={s.id}>
                <PromptCard prompt={s} index={i} />
                <div className="mt-1 flex justify-end">
                  <DeleteButton own={promptItem(s)} onDeleted={onDeleted} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-line-2 px-5 py-8 text-center text-[14px] leading-relaxed text-muted">
            Nothing approved yet. Approved prompts show here, on your public page and on your pass.
          </p>
        )}
      </section>

      {publishedSkills.length > 0 && (
        <section aria-labelledby="own-skills">
          <h2 id="own-skills" className="mb-4 text-[26px] font-semibold tracking-[-0.02em]">
            Skills
          </h2>
          <ul className={NARROW_GRID}>
            {publishedSkills.map((s, i) => (
              <li key={s.id}>
                <SkillCard skill={s} index={i} />
                <div className="mt-1 flex justify-end">
                  <DeleteButton own={skillItem(s)} onDeleted={onDeleted} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

/** Something that is waiting, wasn't approved, or was taken down: its state, and what you can do about it. */
function HiddenRow({ own, onDeleted }: { own: OwnItem; onDeleted: () => void }) {
  const { kind, title, item: s } = own
  return (
    <li className="flex gap-4 rounded-2xl border border-line bg-card p-3 sm:p-4">
      <MiniThumb prompt={kind === 'prompt' ? own.item : { ...own.item, images: own.item.images ?? [] }} className="w-[84px] self-start sm:w-[120px]" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={s.status} />
          {kind === 'skill' && <span className="text-[12.5px] font-semibold text-fg-2">Skill</span>}
          <span className="text-[12.5px] text-muted">Updated {timeAgo(s.updatedAt)}</span>
        </div>
        <p className="mt-1.5 truncate text-[15px] font-semibold">{title}</p>
        <p className="truncate text-[13.5px] text-muted">{s.whatItDoes}</p>
        {s.status === 'rejected' &&
          (s.rejectReason ? (
            <p className="mt-2 rounded-lg bg-danger/10 px-3 py-2 text-[13px] text-danger-2">Reason: {s.rejectReason}</p>
          ) : (
            <p className="mt-2 text-[13px] text-muted">It wasn&apos;t approved. You can edit it and send it again.</p>
          ))}
        {s.status === 'removed' && s.removedReason && (
          <p className="mt-2 rounded-lg bg-danger/10 px-3 py-2 text-[13px] text-danger-2">Removed: {s.removedReason}</p>
        )}
        {s.status === 'pending' && <p className="mt-2 text-[13px] text-muted">Most reviews happen within a day.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {s.status !== 'removed' && (
            <Link to={kind === 'prompt' ? `/share/${s.id}` : `/share/skill/${s.id}`} className={buttonClass('secondary', 'sm')}>
              <Pencil className="size-3.5" aria-hidden /> {s.status === 'rejected' ? 'Edit & resubmit' : 'Edit'}
            </Link>
          )}
          <DeleteButton own={own} onDeleted={onDeleted} />
        </div>
      </div>
    </li>
  )
}

function DeleteButton({ own: { kind, title, item }, onDeleted }: { own: OwnItem; onDeleted: () => void }) {
  return <DeleteItemButton item={{ kind, id: item.id, title }} status={item.status} size="sm" onDeleted={onDeleted} />
}
