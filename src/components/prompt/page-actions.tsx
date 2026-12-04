/** A page's own actions: sharing its link and (a prompt's) reporting it. (Like, save and copy: actions.tsx.) */
import { Flag, Link2 } from 'lucide-react'
import { useState } from 'react'
import { railAction } from '@/components/detail/parts'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { inputClass } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'
import type { Prompt } from '@/lib/api/types'
import { REPORT_REASONS } from '@/lib/catalog'
import { copyText } from '@/lib/clipboard'
import { cn } from '@/lib/cn'
import { useReport } from '@/lib/hooks/mutations'

export function ShareLinkButton({ path, title, text }: { path: string; title: string; text: string }) {
  const toast = useToast()
  return (
    <button
      type="button"
      onClick={async () => {
        const url = `${window.location.origin}${path}`
        if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
          try {
            await navigator.share({ title, text, url })
            return
          } catch {
            /* cancelled: fall back to copying */
          }
        }
        if (await copyText(url)) toast({ title: 'Link copied', tone: 'info' })
      }}
      className={railAction()}
    >
      <Link2 className="size-[17px]" aria-hidden />
      Share
    </button>
  )
}

export function ReportButton({ prompt }: { prompt: Prompt }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={railAction('quiet')}>
        <Flag className="size-4" aria-hidden />
        Report
      </button>
      <ReportDialog open={open} onClose={() => setOpen(false)} prompt={prompt} />
    </>
  )
}

/** Reporting a prompt: by itself, for a button of its own or for an item of its page's "⋯" menu. */
export function ReportDialog({ open, onClose, prompt }: { open: boolean; onClose: () => void; prompt: Prompt }) {
  const [reason, setReason] = useState(REPORT_REASONS[0] ?? '')
  const [note, setNote] = useState('')
  const report = useReport()
  const toast = useToast()

  return (
    <>
      <Dialog open={open} onClose={onClose} title="Report this prompt" description="Reports go to the moderator. Thanks for keeping the site useful.">
        <form
          onSubmit={(event) => {
            event.preventDefault()
            report.mutate(
              { promptId: prompt.id, reason, note },
              {
                onSuccess: () => {
                  onClose()
                  setNote('')
                  toast({ title: 'Report sent', description: "We'll take a look.", tone: 'info' })
                },
                onError: (error) => toast({ title: "Couldn't send the report", description: error.message, tone: 'error' }),
              },
            )
          }}
          className="space-y-4"
        >
          <fieldset className="space-y-2">
            <legend className="sr-only">Reason</legend>
            {REPORT_REASONS.map((option) => (
              <label key={option} className={cn('flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-[14px] transition-colors', reason === option ? 'border-accent/60 bg-accent/10' : 'border-line-2 hover:bg-white/[0.03]')}>
                <input type="radio" name="reason" value={option} checked={reason === option} onChange={() => setReason(option)} className="accent-accent" />
                {option}
              </label>
            ))}
          </fieldset>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 500))}
            rows={3}
            placeholder="Anything else? (optional)"
            className={cn(inputClass, 'resize-none py-3')}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => onClose()}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={report.isPending}>
              Send report
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  )
}
