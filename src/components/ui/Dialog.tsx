import { X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface ModalProps {
  open: boolean
  onClose: () => void
  /** What a screen reader calls it. */
  label: string
  /** "alertdialog": a question that has to be answered. */
  role?: 'dialog' | 'alertdialog'
  /** The ID of what a screen reader reads out with it. */
  describedBy?: string
  /** On phones: a sheet that comes up from the bottom edge, as wide as the screen. */
  sheet?: boolean
  children: ReactNode
  className?: string
}

const SHEET = 'max-sm:mb-0 max-sm:w-full max-sm:max-w-full max-sm:rounded-b-none max-sm:rounded-t-[20px] max-sm:border-x-0 max-sm:border-b-0'

/**
 * A bare native <dialog>: focus trapping, Escape and the inert background come from the browser. The focus starts on whatever
 * is marked `data-autofocus` in it, or else on the first thing there is.
 */
export function Modal({ open, onClose, label, role, describedBy, sheet, children, className }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  // Taken off the page while open: close it first, or the browser won't give the focus back to what opened it.
  useLayoutEffect(() => {
    const dialog = ref.current
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      role={role}
      aria-label={label}
      aria-describedby={describedBy}
      data-sheet={sheet || undefined}
      onClose={() => {
        // (The event comes a moment later: ignore it if the dialog has been opened again since.)
        if (!ref.current?.open) onClose()
      }}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose()
      }}
      className={cn('m-auto border p-0 text-fg shadow-2xl', className, sheet && SHEET)}
    >
      {open && children}
    </dialog>
  )
}

export function CloseButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-fg', className)}
      aria-label="Close"
    >
      <X className="size-4" />
    </button>
  )
}

interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  className?: string
}

/** The usual dialog: a title, an optional line under it, a close button and the content. */
export function Dialog({ open, onClose, title, description, children, className }: DialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      label={title}
      className={cn('w-[min(460px,calc(100vw-32px))] rounded-2xl border-line-2 bg-card', className)}
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[18px] font-semibold">{title}</h2>
            {description && <p className="mt-1 text-[14px] leading-relaxed text-muted">{description}</p>}
          </div>
          <CloseButton onClick={onClose} className="-mr-2 -mt-1" />
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </Modal>
  )
}
