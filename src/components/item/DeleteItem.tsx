/** Deleting a prompt or a skill for good: the button, and the question before it. Who may is for the server to say. */
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { railAction } from '@/components/detail/parts'
import { buttonClass } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useToast } from '@/components/ui/Toast'
import type { ItemRef, PromptStatus } from '@/lib/api/types'
import { useDeleteItem } from '@/lib/hooks/mutations'

/** In its page's rail, under its card on one's profile, or among the admin's controls. */
const LOOKS = {
  rail: () => railAction('delete'),
  button: (size: 'sm' | 'md') => buttonClass('delete', size),
  admin: (size: 'sm' | 'md') => buttonClass('outlineDelete', size),
}

interface Deletable {
  item: ItemRef & { title: string }
  /** What isn't published is nowhere but in its creator's own list. */
  status?: PromptStatus
  /** It is gone: leave its page, or put the focus somewhere that is still there. */
  onDeleted?: () => void
}

/** What deleting says to someone, before it's done: "Delete “Holiday card”". */
export const deleteName = (title: string) => `Delete “${title}”`

export function DeleteItemButton({
  item,
  status = 'published',
  look = 'button',
  size = 'md',
  onDeleted,
}: Deletable & {
  look?: keyof typeof LOOKS
  size?: 'sm' | 'md'
}) {
  const [asking, setAsking] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setAsking(true)} aria-haspopup="dialog" aria-label={deleteName(item.title)} className={LOOKS[look](size)}>
        <Trash2 className={size === 'sm' ? 'size-3.5' : 'size-4'} aria-hidden /> Delete
      </button>
      <DeleteItemDialog open={asking} onClose={() => setAsking(false)} item={item} status={status} onDeleted={onDeleted} />
    </>
  )
}

/**
 * The question, by itself: for a button of its own, or for an item of a page's "⋯" menu. It stays where it is while the
 * deleting is under way, so it is there to say how that went.
 */
export function DeleteItemDialog({ open, onClose, item, status = 'published', onDeleted }: Deletable & { open: boolean; onClose: () => void }) {
  const { kind, id, title } = item
  const [problem, setProblem] = useState<string | null>(null)
  const remove = useDeleteItem()
  const toast = useToast()
  const onSite = status === 'published'

  const close = () => {
    setProblem(null)
    onClose()
  }
  const confirm = async () => {
    setProblem(null)
    try {
      await remove.mutateAsync({ kind, id })
    } catch (error) {
      setProblem(`Couldn't delete it. ${error instanceof Error ? error.message : 'Please try again.'}`)
      return
    }
    onClose()
    toast({
      title: kind === 'prompt' ? 'Prompt deleted' : 'Skill deleted',
      description: onSite ? `“${title}” is off the site for everyone within a minute or two.` : `“${title}” is gone for good.`,
      tone: 'info',
    })
    onDeleted?.()
  }

  return (
    <ConfirmDialog
      open={open}
      onClose={close}
      onConfirm={() => void confirm()}
      title={`Delete this ${kind}?`}
      confirm={`Delete ${kind}`}
      busyLabel="Deleting…"
      busy={remove.isPending}
      problem={problem}
    >
      <p className="break-words font-semibold text-fg">“{title}”</p>
      <p>
        {status === 'pending'
          ? 'It’s waiting for review: deleting it takes it back. '
          : onSite
            ? `It comes off the site with its images and all of its numbers${kind === 'prompt' ? ', likes included' : ''}. `
            : 'It comes off your list. '}
        This can&apos;t be undone.
      </p>
    </ConfirmDialog>
  )
}
