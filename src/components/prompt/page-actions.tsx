/** A prompt page's own actions: sharing its link and reporting it. (Like, save and copy: actions.tsx.) */
import { Flag, Link2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { inputClass } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'
import type { Prompt } from '@/lib/api/types'
import { REPORT_REASONS } from '@/lib/catalog'
import { copyText } from '@/lib/clipboard'
import { cn } from '@/lib/cn'
import { useReport } from '@/lib/hooks/mutations'
import { promptPath } from '@/lib/prompt-utils'

export function ShareLinkButton({ prompt }: { prompt: Prompt }) {
  const toast = useToast()
  return (
    <button
      type="button"
      onClick={async () => {
        const url = `${window.location.origin}${promptPath(prompt)}`
        if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
          try {
            await navigator.share({ title: prompt.title, text: prompt.whatItDoes, url })
            return
          } catch {
            /* cancelled: fall back to copying */
          }
        }
        if (await copyText(url)) toast({ title: 'Link copied', tone: 'info' })
      }}
      className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line-2 px-4 text-[14px] font-semibold text-fg transition-colors hover:bg-white/[0.04] max-sm:flex-1 max-sm:px-2.5 sm:h-10"
    >
      <Link2 className="size-[17px]" aria-hidden />
      Share
    </button>
  )
}

/** On phones just the flag, so the row keeps to one line. */
export function ReportButton({ prompt }: { prompt: Prompt }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState(REPORT_REASONS[0] ?? '')
  const [note, setNote] = useState('')
  const report = useReport()
  const toast = useToast()

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-full px-3 text-[13.5px] font-medium text-muted transition-colors hover:bg-white/[0.04] hover:text-fg max-sm:w-11 max-sm:border max-sm:border-line-2 max-sm:px-0 sm:h-10"
      >
        <Flag className="size-4" aria-hidden />
        <span className="max-sm:sr-only">Report</span>
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Report this prompt" description="Reports go to the moderator. Thanks for keeping the site useful.">
        <form
          onSubmit={(event) => {
            event.preventDefault()
            report.mutate(
              { promptId: prompt.id, reason, note },
              {
                onSuccess: () => {
                  setOpen(false)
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
            <Button variant="ghost" onClick={() => setOpen(false)}>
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
