import { type KeyboardEvent, type ReactNode, useId } from 'react'
import { buttonClass } from './Button'
import { Modal } from './Dialog'

/** What Tab stops at, in a dialog. */
const STOPS = 'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex="0"]'

/** From the last thing in it on to the first, and back: the focus stays in the question. */
export function keepFocusInside(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== 'Tab') return
  const stops = [...event.currentTarget.querySelectorAll<HTMLElement>(STOPS)]
  const first = stops[0]
  const last = stops[stops.length - 1]
  if (!first || !last) return
  const active = document.activeElement
  const leaving = event.shiftKey ? active === first : active === last
  if (!leaving && event.currentTarget.contains(active)) return
  event.preventDefault()
  ;(event.shiftKey ? last : first).focus()
}

/**
 * The question before something that can't be undone. Cancel has the focus at first (Enter alone destroys nothing), Tab stays
 * inside, Esc and a click beside it cancel. What went wrong is said here: a toast would be behind it.
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  children,
  confirm,
  busyLabel,
  busy = false,
  problem,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  /** What happens then. */
  children: ReactNode
  /** On the button that does it, and while it's being done. */
  confirm: string
  busyLabel: string
  busy?: boolean
  problem?: string | null
}) {
  const ids = useId()
  // (Under way, it can't be called off any more.)
  const close = () => {
    if (!busy) onClose()
  }
  return (
    <Modal
      open={open}
      onClose={close}
      label={title}
      role="alertdialog"
      describedBy={`${ids}-what`}
      sheet
      className="w-[min(440px,calc(100vw-32px))] rounded-2xl border-line-2 bg-card"
    >
      <div onKeyDown={keepFocusInside} className="p-6 max-sm:pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <h2 className="text-[19px] font-semibold tracking-[-0.01em]">{title}</h2>
        <div id={`${ids}-what`} className="mt-2 space-y-2 text-[14.5px] leading-relaxed text-fg-2">
          {children}
        </div>
        {problem && (
          <p role="alert" className="mt-4 rounded-xl bg-danger/10 px-4 py-3 text-[13.5px] text-danger-2">
            {problem}
          </p>
        )}
        {/* (Only looks disabled while it is busy: a disabled button would lose the focus.) */}
        <div className="mt-6 flex justify-end gap-2 max-sm:flex-col-reverse">
          <button type="button" data-autofocus aria-disabled={busy} onClick={close} className={buttonClass('outline', 'md', 'aria-disabled:opacity-50 max-sm:h-12')}>
            Cancel
          </button>
          <button
            type="button"
            aria-disabled={busy}
            aria-busy={busy}
            onClick={() => {
              if (!busy) onConfirm()
            }}
            className={buttonClass('destroy', 'md', 'min-w-[128px] aria-disabled:opacity-70 max-sm:h-12')}
          >
            {busy ? busyLabel : confirm}
          </button>
        </div>
      </div>
    </Modal>
  )
}
