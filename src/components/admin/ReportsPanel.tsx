import { Flag, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { EmptyState, Skeleton } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import type { ReportItem } from '@/lib/api/types'
import { timeAgo } from '@/lib/format'
import { useResolveReport } from '@/lib/hooks/mutations'
import { useAdminReports } from '@/lib/hooks/queries'
import { promptPath } from '@/lib/prompt-utils'
import { BanButton, RemovePromptButton } from './moderation'

/** Open reports, oldest first: dismiss them, or remove the prompt (which closes all its reports). */
export function ReportsPanel() {
  const reports = useAdminReports(true)
  if (reports.isPending) return <Skeleton className="h-40 rounded-2xl" />
  const items = reports.data ?? []
  if (!items.length)
    return (
      <EmptyState icon={ShieldCheck} title="No open reports">
        When visitors report a prompt, it shows up here.
      </EmptyState>
    )
  return (
    <ol className="space-y-3">
      {items.map((report) => (
        <ReportRow key={report.id} report={report} />
      ))}
    </ol>
  )
}

function ReportRow({ report }: { report: ReportItem }) {
  const resolve = useResolveReport()
  const toast = useToast()
  const { prompt } = report
  return (
    <li className="rounded-2xl border border-line bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-[13px] font-semibold text-warning">
            <Flag className="size-4" aria-hidden /> {report.reason}
            {report.openReportsOnPrompt > 1 && (
              <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[12px]">
                {report.openReportsOnPrompt} reports on this prompt
              </span>
            )}
          </p>
          <Link to={promptPath(prompt)} target="_blank" className="mt-1.5 block truncate text-[16px] font-semibold hover:underline">
            {prompt.title}
          </Link>
          <p className="mt-0.5 text-[13px] text-muted">
            by @{prompt.author.handle}
            {prompt.author.banned && ' (banned)'} · reported {timeAgo(report.createdAt)}
          </p>
          {report.note && <p className="mt-2 whitespace-pre-wrap text-[14px] text-fg-2">“{report.note}”</p>}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          loading={resolve.isPending}
          onClick={() =>
            resolve.mutate(
              { id: report.id, action: 'dismiss' },
              { onError: (error) => toast({ title: "Couldn't dismiss it", description: error.message, tone: 'error' }) },
            )
          }
        >
          Dismiss
        </Button>
        {prompt.status === 'published' && (
          <RemovePromptButton promptId={prompt.id} title={prompt.title} defaultReason={report.reason} size="sm" />
        )}
        <BanButton handle={prompt.author.handle} banned={prompt.author.banned} />
      </div>
    </li>
  )
}
