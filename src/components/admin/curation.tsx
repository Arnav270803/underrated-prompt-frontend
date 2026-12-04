/** Admin controls for what is published: the Admin choice flag, the credit, and taking a skill down. */
import { Award, EyeOff, Feather, Plus, Trash2, X } from 'lucide-react'
import { type FormEvent, useId, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Field, inputClass } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'
import { CONTENT_LIMITS } from '@/contract/limits'
import type { CreditDetail } from '@/contract/credit'
import type { CreditInput, ItemKind } from '@/lib/api/types'
import { cn } from '@/lib/cn'
import { toCreditInput } from '@/lib/credit'
import { useCurate, useRemoveSkill } from '@/lib/hooks/mutations'

const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Please try again.')

/** What the controls below are about. */
interface Item {
  kind: ItemKind
  id: string
  title: string
}

/**
 * Turns the Admin choice flag over, and says so. Kept by whatever stays on the page (a button, or the page's "⋯" menu, whose
 * items are gone as soon as one is chosen), so that what the server says still has somewhere to go.
 */
export function useAdminChoice({ kind, id, title }: Item, on: boolean) {
  const curate = useCurate()
  const toast = useToast()
  const toggle = () =>
    curate.mutate(
      { kind, id, change: { adminChoice: !on } },
      {
        onSuccess: () =>
          toast({
            title: on ? 'No longer an Admin choice' : 'Admin choice',
            description: `“${title}” ${on ? 'loses its badge' : 'gets the badge'} everywhere within a minute or two.`,
            tone: 'info',
          }),
        onError: (error) => toast({ title: "Couldn't change it", description: errorText(error), tone: 'error' }),
      },
    )
  return { toggle, pending: curate.isPending }
}

export function AdminChoiceButton({ item, on, size = 'md' }: { item: Item; on: boolean; size?: 'sm' | 'md' }) {
  const { toggle, pending } = useAdminChoice(item, on)
  return (
    <Button variant={on ? 'secondary' : 'outline'} size={size} aria-pressed={on} loading={pending} onClick={toggle}>
      {!pending && <Award className={cn('size-4', on && 'text-accent')} aria-hidden />}
      {on ? 'Admin choice: on' : 'Make it Admin choice'}
    </Button>
  )
}

/** What the button (and a menu's item) says. */
export const creditLabel = (credit: CreditDetail | null | undefined) => (credit ? 'Edit credit' : 'Add credit')

export function EditCreditButton({ item, credit, size = 'md' }: { item: Item; credit: CreditDetail | null | undefined; size?: 'sm' | 'md' }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" size={size} onClick={() => setOpen(true)}>
        <Feather className="size-4" aria-hidden /> {creditLabel(credit)}
      </Button>
      <CreditDialog open={open} onClose={() => setOpen(false)} item={item} credit={credit} />
    </>
  )
}

/** The credit's form, in its dialog: for the button above, or for an item of a page's "⋯" menu. */
export function CreditDialog({ open, onClose, item, credit }: { open: boolean; onClose: () => void; item: Item; credit: CreditDetail | null | undefined }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={credit ? 'Edit the credit' : 'Add a credit'}
      description={`Who made “${item.title}”, when it isn't the poster's own work. Everyone sees it.`}
      className="w-[min(600px,calc(100vw-24px))]"
    >
      <CreditForm item={item} credit={credit} onDone={onClose} />
    </Dialog>
  )
}

const L = CONTENT_LIMITS.credit

function CreditForm({ item: { kind, id, title }, credit, onDone }: { item: Item; credit: CreditDetail | null | undefined; onDone: () => void }) {
  const [input, setInput] = useState(() => toCreditInput(credit))
  const [problem, setProblem] = useState<string | null>(null)
  const curate = useCurate()
  const toast = useToast()
  const ids = useId()
  const set = (change: Partial<CreditInput>) => setInput((now) => ({ ...now, ...change }))
  const setAuthor = (at: number, change: Partial<CreditInput['authors'][number]>) =>
    set({ authors: input.authors.map((author, i) => (i === at ? { ...author, ...change } : author)) })

  const save = (next: CreditInput | null) => {
    setProblem(null)
    curate.mutate(
      { kind, id, change: { credit: next } },
      {
        onSuccess: () => {
          onDone()
          toast({ title: next ? 'Credit saved' : 'Credit removed', description: `“${title}” shows it within a minute or two.`, tone: 'info' })
        },
        onError: (error) => setProblem(errorText(error)),
      },
    )
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    // An empty row isn't an author.
    save({ ...input, authors: input.authors.filter(({ name, url }) => name.trim() || url.trim()) })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-[14px] font-semibold">Authors</legend>
        <ul className="space-y-2">
          {input.authors.map((author, i) => (
            <li key={i} className="flex items-center gap-2">
              <input
                value={author.name}
                onChange={(e) => setAuthor(i, { name: e.target.value })}
                maxLength={L.name}
                required={i === 0}
                placeholder="Name or account"
                aria-label={`Author ${i + 1}: name or account`}
                className={cn(inputClass, 'h-10 min-w-0 flex-[2]')}
              />
              <input
                value={author.url}
                onChange={(e) => setAuthor(i, { url: e.target.value })}
                type="url"
                maxLength={L.url}
                placeholder="https://github.com/…"
                aria-label={`Author ${i + 1}: link`}
                className={cn(inputClass, 'h-10 min-w-0 flex-[3]')}
              />
              <button
                type="button"
                onClick={() => set({ authors: input.authors.filter((_, at) => at !== i) })}
                disabled={input.authors.length === 1}
                aria-label={`Remove author ${i + 1}`}
                className="grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-white/5 hover:text-fg disabled:pointer-events-none disabled:opacity-40"
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
        {input.authors.length < L.authors && (
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => set({ authors: [...input.authors, { name: '', url: '' }] })}>
            <Plus className="size-4" aria-hidden /> Another author
          </Button>
        )}
      </fieldset>

      <Field label="Exact source" htmlFor={`${ids}-source`} optional hint="On GitHub: the file at one commit, so it stays what it was.">
        <input
          id={`${ids}-source`}
          value={input.sourceUrl}
          onChange={(e) => set({ sourceUrl: e.target.value })}
          type="url"
          maxLength={L.url}
          placeholder="https://github.com/owner/repo/blob/…"
          className={cn(inputClass, 'h-10')}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
        <Field label="Licence" htmlFor={`${ids}-license`} optional>
          <input
            id={`${ids}-license`}
            value={input.license}
            onChange={(e) => set({ license: e.target.value })}
            maxLength={L.license}
            placeholder="MIT"
            className={cn(inputClass, 'h-10')}
          />
        </Field>
        <Field label="Licence text" htmlFor={`${ids}-license-url`} optional>
          <input
            id={`${ids}-license-url`}
            value={input.licenseUrl}
            onChange={(e) => set({ licenseUrl: e.target.value })}
            type="url"
            maxLength={L.url}
            placeholder="https://…"
            className={cn(inputClass, 'h-10')}
          />
        </Field>
      </div>
      <Field label="What differs from the source" htmlFor={`${ids}-changes`} optional>
        <input
          id={`${ids}-changes`}
          value={input.changes}
          onChange={(e) => set({ changes: e.target.value })}
          maxLength={L.changes}
          placeholder="Word for word."
          className={cn(inputClass, 'h-10')}
        />
      </Field>
      <Field label="Licence notice" htmlFor={`${ids}-notice`} optional hint="What the licence asks to be kept with a copy: the copyright line and the permission notice.">
        <textarea
          id={`${ids}-notice`}
          value={input.notice}
          onChange={(e) => set({ notice: e.target.value })}
          maxLength={L.notice}
          rows={5}
          className={cn(inputClass, 'py-2.5 font-mono text-[12.5px] leading-relaxed')}
        />
      </Field>

      {problem && (
        <p role="alert" className="rounded-xl bg-danger/10 px-4 py-3 text-[13.5px] text-danger-2">
          {problem}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {credit && (
          <Button variant="danger" className="mr-auto" disabled={curate.isPending} onClick={() => save(null)}>
            <Trash2 className="size-4" aria-hidden /> Remove credit
          </Button>
        )}
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={curate.isPending}>
          Save
        </Button>
      </div>
    </form>
  )
}

interface SkillTakingDown {
  skillId: string
  name: string
  onRemoved?: () => void
}

export function RemoveSkillButton({ size = 'md', ...props }: SkillTakingDown & { size?: 'sm' | 'md' }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="danger" size={size} onClick={() => setOpen(true)}>
        <EyeOff className="size-4" aria-hidden /> Take down
      </Button>
      <TakeDownSkillDialog open={open} onClose={() => setOpen(false)} {...props} />
    </>
  )
}

/** The question with its reason, by itself: for the button above, or for an item of a page's "⋯" menu. */
export function TakeDownSkillDialog({ open, onClose, skillId, name, onRemoved }: SkillTakingDown & { open: boolean; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const remove = useRemoveSkill()
  const toast = useToast()

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        title="Take this skill down?"
        description="It comes off every page within a minute or two, and an import doesn't bring it back. Whoever posted it keeps it, and sees your reason."
      >
        <form
          onSubmit={(event) => {
            event.preventDefault()
            remove.mutate(
              { id: skillId, reason: reason.trim() },
              {
                onSuccess: () => {
                  onClose()
                  toast({ title: 'Taken down', description: `“${name}” disappears from the site within a minute or two.`, tone: 'info' })
                  onRemoved?.()
                },
                onError: (error) => toast({ title: "Couldn't take it down", description: errorText(error), tone: 'error' }),
              },
            )
          }}
          className="space-y-4"
        >
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value.slice(0, 300))}
            placeholder="Reason (whoever posted it sees this)"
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
