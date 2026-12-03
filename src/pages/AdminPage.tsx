import { Check, CircleCheck, Inbox, Layers, ShieldAlert, ShieldCheck, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '@/auth/AuthProvider'
import { AvatarsPanel } from '@/components/admin/AvatarsPanel'
import { ChoicePanel } from '@/components/admin/ChoicePanel'
import { BanButton } from '@/components/admin/moderation'
import { ReportsPanel } from '@/components/admin/ReportsPanel'
import { VisitorsPanel } from '@/components/admin/VisitorsPanel'
import { SignInPanel } from '@/components/auth/SignInPanel'
import { ImageStrip } from '@/components/images/ImageStrip'
import { HighlightedPrompt, ToolChip, TypeBadge } from '@/components/prompt/bits'
import { PromptCard } from '@/components/prompt/PromptCard'
import { SkillCard } from '@/components/skill/SkillCard'
import { Button } from '@/components/ui/Button'
import { inputClass } from '@/components/ui/Field'
import { EmptyState, Page, PageHeader, Skeleton } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import type { QueueItem, SimilarPrompt, SkillSubmission, Submission } from '@/lib/api/types'
import { REJECT_REASONS } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { timeAgo } from '@/lib/format'
import { useModerate } from '@/lib/hooks/mutations'
import { useAdminQueue, useAdminReports, useIsAdmin } from '@/lib/hooks/queries'
import { promptPath } from '@/lib/prompt-utils'

const titleOf = (item: QueueItem) => (item.kind === 'prompt' ? item.submission.title : item.submission.name)

export default function AdminPage() {
  const { session } = useAuth()
  // The server's answer (GET /api/me); every admin request is checked again on the server.
  const { isAdmin, checking } = useIsAdmin()
  const queue = useAdminQueue(isAdmin)
  const reports = useAdminReports(isAdmin)
  const [tab, setTab] = useState<'queue' | 'reports' | 'choice' | 'photos' | 'visitors'>('queue')
  const [selected, setSelected] = useState(0)
  const [rejecting, setRejecting] = useState<string | null>(null)
  const moderate = useModerate()
  const toast = useToast()
  const items = queue.data ?? []

  const approve = (item: QueueItem) =>
    moderate.mutate(
      { kind: item.kind, id: item.submission.id, action: 'approve' },
      {
        onSuccess: () =>
          toast({
            title: 'Approved',
            // The publisher puts it out on its next run (every minute); open lists refresh by themselves.
            description: `“${titleOf(item)}” goes live ${item.kind === 'prompt' ? 'on All and in its category' : 'among the skills'} within a minute or two.`,
          }),
      },
    )

  // Keyboard review: J/K to move, A to approve, R to reject.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (tab !== 'queue' || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || rejecting || moderate.isPending) return
      if (document.querySelector('dialog[open]')) return
      const item = items[selected]
      if (event.key === 'j') setSelected((i) => Math.min(items.length - 1, i + 1))
      else if (event.key === 'k') setSelected((i) => Math.max(0, i - 1))
      else if (event.key === 'a' && item) approve(item)
      else if (event.key === 'r' && item) setRejecting(item.submission.id)
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    if (selected > items.length - 1) setSelected(Math.max(0, items.length - 1))
  }, [items.length, selected])

  if (!session) return <SignInPanel title="Admins only" reason="Sign in with the admin account to review submissions." />
  if (checking)
    return (
      <div className="space-y-4 px-1 pt-2" aria-busy="true">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    )
  if (!isAdmin)
    return <EmptyState icon={ShieldCheck} title="Admins only">This page is for reviewing submissions.</EmptyState>

  return (
    <Page className="px-1">
      <title>Review queue · Underrated Prompts</title>
      <PageHeader
        icon={ShieldCheck}
        title="Review queue"
        description={
          <>
            Oldest first. Shortcuts: <Kbd>J</Kbd>/<Kbd>K</Kbd> move, <Kbd>A</Kbd> approve, <Kbd>R</Kbd> reject.
          </>
        }
      />

      <div role="tablist" aria-label="Moderation" className="no-scrollbar mb-5 inline-flex max-w-full overflow-x-auto rounded-full border border-line-2 p-1">
        {(
          [
            ['queue', 'Waiting for review', items.length],
            ['reports', 'Reports', reports.data?.length ?? 0],
            // (No count: they don't wait for anything.)
            ['choice', 'Admin choice', 0],
            ['photos', 'Photos', 0],
            ['visitors', 'Visitors', 0],
          ] as const
        ).map(([id, label, count]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              'h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold transition-colors',
              tab === id ? 'bg-pill text-fg' : 'text-muted hover:text-fg',
            )}
          >
            {label}
            {count > 0 && <span className="ml-1.5 tabular-nums text-accent">{count}</span>}
          </button>
        ))}
      </div>

      {tab === 'visitors' ? (
        <VisitorsPanel />
      ) : tab === 'photos' ? (
        <AvatarsPanel />
      ) : tab === 'choice' ? (
        <ChoicePanel />
      ) : tab === 'reports' ? (
        <ReportsPanel />
      ) : queue.isPending ? (
        <div className="space-y-4">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState icon={Inbox} title="Nothing to review">
          New submissions show up here.
        </EmptyState>
      ) : (
        <ol className="space-y-4">
          {items.map((item, i) => (
            <QueueCard
              key={item.submission.id}
              item={item}
              active={i === selected}
              onFocus={() => setSelected(i)}
              onApprove={() => approve(item)}
              busy={moderate.isPending && moderate.variables?.id === item.submission.id}
              rejecting={rejecting === item.submission.id}
              onStartReject={() => setRejecting(item.submission.id)}
              onCancelReject={() => setRejecting(null)}
              onReject={(reason) =>
                moderate.mutate(
                  { kind: item.kind, id: item.submission.id, action: 'reject', reason },
                  {
                    onSuccess: () => {
                      setRejecting(null)
                      toast({
                        title: 'Rejected',
                        description: reason
                          ? 'It stays off the site. The creator sees your reason and can resubmit.'
                          : 'It stays off the site. The creator sees it was not approved and can resubmit.',
                        tone: 'info',
                      })
                    },
                  },
                )
              }
            />
          ))}
        </ol>
      )}
    </Page>
  )
}

function Kbd({ children }: { children: string }) {
  return <kbd className="mx-0.5 rounded border border-line-2 bg-card px-1.5 py-px font-mono text-[12px] text-fg-2">{children}</kbd>
}

interface QueueCardProps {
  item: QueueItem
  active: boolean
  busy: boolean
  rejecting: boolean
  onFocus: () => void
  onApprove: () => void
  onStartReject: () => void
  onCancelReject: () => void
  onReject: (reason: string) => void
}

function QueueCard({ item, active, busy, rejecting, onFocus, onApprove, onStartReject, onCancelReject, onReject }: QueueCardProps) {
  const { submission: s } = item
  // Both optional: rejecting needs no reason.
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')

  return (
    <li
      onClick={onFocus}
      className={cn('rounded-2xl border bg-card p-4 transition-colors sm:p-5', active ? 'border-accent/50 ring-1 ring-accent/30' : 'border-line')}
    >
      <div className="flex flex-col gap-5 md:flex-row">
        <div className="w-full shrink-0 md:w-[277px]">
          {item.kind === 'prompt' ? <PromptCard prompt={item.submission} inert /> : <SkillCard skill={item.submission} inert />}
          <p className="mt-2 text-[12.5px] text-muted">
            by @{s.author.handle} · submitted {timeAgo(s.createdAt)}
            {item.author && (
              <>
                {' · '}
                {item.author.approvedCount
                  ? `${item.author.approvedCount} approved before`
                  : 'first submission'}
                {item.author.banned && ' · banned'}
              </>
            )}
          </p>
        </div>

        <div className="min-w-0 flex-1 space-y-4">
          {/* Everything that goes public on approval, so nothing is published unseen. */}
          {item.kind === 'prompt' ? <PromptDetails submission={item.submission} /> : <SkillDetails submission={item.submission} />}
          <ImageStrip images={s.images ?? []} title={titleOf(item)} />
          {item.kind === 'prompt' && <Originality similar={item.similar} />}

          {rejecting ? (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                onReject([reason, note.trim()].filter(Boolean).join('. '))
              }}
              className="space-y-3 rounded-xl border border-line-2 p-4"
            >
              <p className="text-[14px] font-semibold">Reject it? It stays off the site.</p>
              <p className="text-[13px] text-muted">A reason is optional. If you give one, only the creator sees it.</p>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                aria-label="Reason (optional)"
                className={cn(inputClass, 'h-10')}
                autoFocus
              >
                <option value="">No reason</option>
                {REJECT_REASONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
              <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 200))} placeholder="Add a note (optional)" className={cn(inputClass, 'h-10')} />
              <div className="flex gap-2">
                <Button type="submit" variant="danger" loading={busy}>
                  Reject
                </Button>
                <Button variant="ghost" onClick={onCancelReject}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" onClick={onApprove} loading={busy}>
                <Check className="size-4" aria-hidden /> Approve
              </Button>
              <Button variant="outline" onClick={onStartReject} disabled={busy}>
                <X className="size-4" aria-hidden /> Reject
              </Button>
              {item.author && (
                <span className="ml-auto">
                  <BanButton handle={item.author.handle} banned={item.author.banned} />
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  )
}

/* ---------------------------------------------------------------- what is in a submission */

const TEXT_BOX = 'overflow-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-inset px-4 py-3 text-fg-2'

function PromptDetails({ submission: s }: { submission: Submission }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <TypeBadge type={s.type} />
        {s.tools.map((t) => (
          <ToolChip key={t} tool={t} />
        ))}
        {s.tags.map((t) => (
          <span key={t} className="text-[12.5px] text-muted">#{t}</span>
        ))}
      </div>
      <div>
        <p className="text-[17px] font-semibold">{s.title}</p>
        <p className="mt-1 text-[14px] text-fg-2">{s.whatItDoes}</p>
      </div>
      <div className={cn(TEXT_BOX, 'max-h-48 font-mono text-[13px] leading-relaxed')}>
        <HighlightedPrompt body={s.body} />
      </div>
      {(s.tips || s.settings) && (
        <p className="text-[13px] text-muted">
          {s.tips && <>Tips: {s.tips} </>}
          {s.settings && <span className="font-mono">{s.settings}</span>}
        </p>
      )}
      {s.sampleOutput && (
        <div>
          <p className="text-[12.5px] font-semibold text-muted">Sample output</p>
          <p className={cn(TEXT_BOX, 'mt-1 max-h-32 text-[13px]')}>{s.sampleOutput}</p>
        </div>
      )}
      {s.videoUrl && (
        <p className="break-all text-[13px] text-muted">
          Video link:{' '}
          <a href={s.videoUrl} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-fg-2 underline underline-offset-2">
            {s.videoUrl}
          </a>
        </p>
      )}
    </>
  )
}

/** People's agents do what a skill says, and people run what installs it: the text and the command are there in full. */
function SkillDetails({ submission: s }: { submission: SkillSubmission }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line-2 px-2.5 py-1 text-[12.5px] font-semibold text-fg-2">
          <Layers className="size-3.5 text-accent" aria-hidden />
          Skill
        </span>
        <TypeBadge type={s.type} />
      </div>
      <div>
        <p className="text-[17px] font-semibold">{s.name}</p>
        <p className="mt-1 text-[14px] text-fg-2">{s.whatItDoes}</p>
      </div>
      <div className={cn(TEXT_BOX, 'max-h-72 font-mono text-[13px] leading-relaxed')}>{s.body}</div>
      {s.install.map((step, i) => (
        <div key={`${step.label}-${i}`}>
          <p className="text-[12.5px] font-semibold text-muted">{step.label}</p>
          {step.command && <p className={cn(TEXT_BOX, 'mt-1 font-mono text-[13px]')}>{step.command}</p>}
          {step.text && <p className="mt-1 text-[13px] text-fg-2">{step.text}</p>}
        </div>
      ))}
      {s.requirements && <p className="text-[13px] text-muted">Needs: {s.requirements}</p>}
      <p className="flex items-start gap-2 rounded-xl bg-warning/10 px-4 py-3 text-[13.5px] text-warning">
        <ShieldAlert className="mt-px size-4 shrink-0" aria-hidden />
        Read all of it before you approve it: agents do what a skill says, and people run its command.
      </p>
    </>
  )
}

function Originality({ similar }: { similar: SimilarPrompt[] }) {
  // Weak overlaps (shared everyday words) are noise; only flag real look-alikes.
  const matches = similar.filter((m) => m.similarity >= 0.3)
  const top = matches[0]
  return (
    <div className={cn('rounded-xl px-4 py-3 text-[13.5px]', !top ? 'bg-success/10 text-success' : top.similarity > 0.6 ? 'bg-danger/10 text-danger-2' : 'bg-warning/10 text-warning')}>
      {!top ? (
        <span className="inline-flex items-center gap-2">
          <CircleCheck className="size-4" aria-hidden /> Originality check: looks original
          {similar[0] && ` (closest match is ${Math.round(similar[0].similarity * 100)}% similar)`}.
        </span>
      ) : (
        <>
          <p className="font-semibold">Originality check: similar prompts found</p>
          <ul className="mt-1.5 space-y-1">
            {matches.map((m) => (
              <li key={m.prompt.id}>
                {Math.round(m.similarity * 100)}% similar to{' '}
                <Link to={promptPath(m.prompt)} target="_blank" className="font-semibold underline underline-offset-2">
                  {m.prompt.title}
                </Link>{' '}
                by @{m.prompt.author.handle}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
