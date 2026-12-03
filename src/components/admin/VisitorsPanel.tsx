import { Users } from 'lucide-react'
import { EmptyState, Skeleton } from '@/components/ui/misc'
import { useVisitorSources } from '@/lib/hooks/queries'

/** Where visitors first came from (?ref= or the referring site), and who comes back. Days are IST. */
export function VisitorsPanel() {
  const stats = useVisitorSources(true)
  if (stats.isPending) return <Skeleton className="h-60 rounded-2xl" />
  if (stats.isError || !stats.data)
    return (
      <EmptyState icon={Users} title="Couldn’t load visitors">
        Try again in a moment.
      </EmptyState>
    )
  const { bySource, returning, daily, tracked, today } = stats.data
  const most = Math.max(1, ...daily.map((d) => d.newVisitors + d.returning))
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Figure label="Visitors tracked" value={tracked} note="since source tracking began" />
        <Figure label="Returning, all time" value={returning.allTime} note="came back on a later day" />
        <Figure label="Returning, last 7 days" value={returning.last7d} note="distinct browsers" />
      </div>

      <section className="rounded-2xl border border-line bg-card p-4 sm:p-5" aria-label="Visitors by source">
        <h2 className="text-[15px] font-semibold">Visitors by source</h2>
        <p className="mt-0.5 text-[13px] text-muted">
          By where each browser first came from. “earlier” = counted before tracking began. “direct” = no ?ref= and no outside
          referrer.
        </p>
        {bySource.length === 0 ? (
          <p className="mt-3 text-[14px] text-muted">Nothing yet. Visits are recorded from now on.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[22rem] text-left text-[14px] tabular-nums">
              <thead className="text-[12px] uppercase tracking-wide text-muted">
                <tr>
                  <th className="py-1.5 pr-3 font-semibold">Source</th>
                  <th className="px-3 py-1.5 text-right font-semibold">All time</th>
                  <th className="px-3 py-1.5 text-right font-semibold">Seen, 7 days</th>
                  <th className="py-1.5 pl-3 text-right font-semibold">New, 7 days</th>
                </tr>
              </thead>
              <tbody>
                {bySource.map((row) => (
                  <tr key={row.source} className="border-t border-line">
                    <td className="py-1.5 pr-3 font-medium">{row.source}</td>
                    <td className="px-3 py-1.5 text-right">{row.allTime}</td>
                    <td className="px-3 py-1.5 text-right">{row.last7d}</td>
                    <td className="py-1.5 pl-3 text-right">{row.new7d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-card p-4 sm:p-5" aria-label="Last 14 days">
        <h2 className="text-[15px] font-semibold">Last 14 days</h2>
        <p className="mt-0.5 text-[13px] text-muted">New and returning visitors per day (IST). Today is {today}.</p>
        <ol className="mt-3 space-y-1">
          {daily.map((d) => (
            <li key={d.day} className="flex items-center gap-3 text-[13px] tabular-nums">
              <span className="w-24 shrink-0 text-muted">{d.day.slice(5)}</span>
              <span className="flex h-3 flex-1 overflow-hidden rounded-full bg-pill" aria-hidden>
                <span className="bg-accent" style={{ width: `${(d.returning / most) * 100}%` }} />
                <span className="bg-muted/50" style={{ width: `${(d.newVisitors / most) * 100}%` }} />
              </span>
              <span className="w-28 shrink-0 text-right">
                {d.returning} returning · {d.newVisitors} new
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

function Figure({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-[26px] font-bold tabular-nums">{value}</p>
      <p className="text-[12px] text-muted">{note}</p>
    </div>
  )
}