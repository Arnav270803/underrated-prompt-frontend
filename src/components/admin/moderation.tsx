/**
 * Admin controls: take a prompt down with a reason (deleting it for good is another thing: components/item), take down a
 * creator's photo, ban or unban a creator.
 */
import { Ban, EyeOff, ImageOff, UserCheck } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { inputClass } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/lib/cn'
import { useRemovePrompt, useSetBan, useTakeDownAvatar } from '@/lib/hooks/mutations'

const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Please try again.')

interface TakingDown {
  promptId: string
  title: string
  defaultReason?: string
  onRemoved?: () => void
}

export function RemovePromptButton({ size = 'md', ...props }: TakingDown & { size?: 'sm' | 'md' }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="danger" size={size} onClick={() => setOpen(true)}>
        <EyeOff className="size-4" aria-hidden /> Take down
      </Button>
      <TakeDownPromptDialog open={open} onClose={() => setOpen(false)} {...props} />
    </>
  )
}

/** The question with its reason, by itself: for the button above, or for an item of a page's "⋯" menu. */
export function TakeDownPromptDialog({
  open,
  onClose,
  promptId,
  title,
  defaultReason = '',
  onRemoved,
}: TakingDown & { open: boolean; onClose: () => void }) {
  const [reason, setReason] = useState(defaultReason)
  const remove = useRemovePrompt()
  const toast = useToast()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    remove.mutate(
      { id: promptId, reason: reason.trim() },
      {
        onSuccess: () => {
          onClose()
          toast({ title: 'Taken down', description: `“${title}” disappears from the site within a minute or two.`, tone: 'info' })
          onRemoved?.()
        },
        onError: (error) => toast({ title: "Couldn't take it down", description: errorText(error), tone: 'error' }),
      },
    )
  }

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        title="Take this prompt down?"
        description="It comes off every page within a minute or two. Its creator keeps it, and sees your reason beside it."
      >
        <form onSubmit={submit} className="space-y-4">
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value.slice(0, 300))}
            placeholder="Reason (the creator sees this)"
            required
            minLength={3}
            className={cn(inputClass, 'h-10')}
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => onClose()}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={remove.isPending}>
              Take down
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  )
}

export function RemovePhotoButton({ handle }: { handle: string }) {
  const [open, setOpen] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const takeDown = useTakeDownAvatar()
  const toast = useToast()

  return (
    <>
      <Button
        variant="danger"
        size="sm"
        onClick={() => {
          setProblem(null)
          setOpen(true)
        }}
      >
        <ImageOff className="size-4" aria-hidden /> Remove photo
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Remove @${handle}'s photo?`}
        description="Their pass goes back to the generated mark, everywhere within a minute or two. They can choose another photo, unless you ban them."
      >
        {problem && (
          <p role="alert" className="mb-4 rounded-xl bg-danger/10 px-4 py-3 text-[13.5px] text-danger-2">
            {problem}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={takeDown.isPending}
            onClick={() =>
              takeDown.mutate(handle, {
                onSuccess: () => {
                  setOpen(false)
                  toast({ title: 'Photo removed', description: `@${handle} has their mark again within a minute or two.`, tone: 'info' })
                },
                onError: (error) => setProblem(errorText(error)),
              })
            }
          >
            Remove photo
          </Button>
        </div>
      </Dialog>
    </>
  )
}

export function BanButton({ handle, banned }: { handle: string; banned: boolean }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const setBan = useSetBan()
  const toast = useToast()

  if (banned) {
    return (
      <Button
        variant="outline"
        size="sm"
        loading={setBan.isPending}
        onClick={() =>
          setBan.mutate(
            { handle, banned: false },
            {
              onSuccess: () => toast({ title: `@${handle} can share again`, tone: 'info' }),
              onError: (error) => toast({ title: "Couldn't unban", description: errorText(error), tone: 'error' }),
            },
          )
        }
      >
        <UserCheck className="size-4" aria-hidden /> Unban @{handle}
      </Button>
    )
  }

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <Ban className="size-4" aria-hidden /> Ban @{handle}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Ban @${handle}?`}
        description="They won't be able to share prompts or upload images. Their published prompts stay up until you remove them."
      >
        <form
          onSubmit={(event) => {
            event.preventDefault()
            setBan.mutate(
              { handle, banned: true, reason: reason.trim() },
              {
                onSuccess: () => {
                  setOpen(false)
                  toast({ title: `@${handle} is banned`, tone: 'info' })
                },
                onError: (error) => toast({ title: "Couldn't ban", description: errorText(error), tone: 'error' }),
              },
            )
          }}
          className="space-y-4"
        >
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value.slice(0, 300))}
            placeholder="Reason (for your records)"
            className={cn(inputClass, 'h-10')}
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={setBan.isPending}>
              Ban
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  )
}
