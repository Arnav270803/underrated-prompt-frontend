/**
 * Everything on a prompt's or a skill's page that only some people do, behind one "⋯" button: reporting it, deleting what
 * one posted oneself, and the admin's controls (the Admin choice flag, the credit, the images, taking it down, deleting it).
 * Whoever has none of these sees no button. The dialogs are the same ones the admin's lists use.
 */
import { Award, Ellipsis, EyeOff, Feather, Flag, Images, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { creditLabel, CreditDialog, TakeDownSkillDialog, useAdminChoice } from '@/components/admin/curation'
import { ImagesDialog, imagesLabel } from '@/components/admin/images'
import { TakeDownPromptDialog } from '@/components/admin/moderation'
import { ReportDialog } from '@/components/prompt/page-actions'
import { type MenuGroup, type MenuItem, MenuButton } from '@/components/ui/Menu'
import type { CreditDetail } from '@/contract/credit'
import type { ItemKind, Prompt } from '@/lib/api/types'
import { deleteName, DeleteItemDialog } from './DeleteItem'

type Open = 'report' | 'delete' | 'credit' | 'images' | 'takedown' | null

export interface ItemMenuProps {
  item: { kind: ItemKind; id: string; title: string }
  /** Whoever posted it is looking. */
  mine: boolean
  /** The server says this is the admin. */
  isAdmin: boolean
  adminChoice: boolean
  credit: CreditDetail | null | undefined
  imageCount: number
  /** A prompt can be reported (by anybody but whoever posted it). */
  reportable?: Prompt
  /** Deleted: where to go. Taken down: the same, for the admin. */
  onDeleted: () => void
  onTakenDown: () => void
  className?: string
}

/** The groups of the menu, by who is looking: what they say and what they do. */
export function itemMenuGroups(
  { item, mine, isAdmin, adminChoice, credit, imageCount, reportable }: Omit<ItemMenuProps, 'onDeleted' | 'onTakenDown' | 'className'>,
  open: (which: Exclude<Open, null>) => void,
  choice: { toggle: () => void; pending: boolean },
): MenuGroup[] {
  const deleting: MenuItem = { label: 'Delete', name: deleteName(item.title), icon: Trash2, danger: true, onSelect: () => open('delete') }
  const own: MenuItem[] = []
  if (reportable && !mine) own.push({ label: 'Report', name: `Report “${item.title}”`, icon: Flag, onSelect: () => open('report') })
  if (mine) own.push(deleting)
  const admin: MenuItem[] = isAdmin
    ? [
        { label: 'Admin choice', icon: Award, checked: adminChoice, disabled: choice.pending, onSelect: choice.toggle },
        { label: creditLabel(credit), icon: Feather, onSelect: () => open('credit') },
        { label: imagesLabel(imageCount), icon: Images, onSelect: () => open('images') },
        { label: 'Take down', name: `Take down “${item.title}”`, icon: EyeOff, danger: true, onSelect: () => open('takedown') },
        ...(mine ? [] : [deleting]),
      ]
    : []
  return [{ items: own }, { label: 'Admin', items: admin }]
}

export function ItemMenu(props: ItemMenuProps) {
  const { item, isAdmin, adminChoice, credit, reportable, onDeleted, onTakenDown, className } = props
  const [dialog, setDialog] = useState<Open>(null)
  const more = useRef<HTMLButtonElement>(null)
  const choice = useAdminChoice(item, adminChoice)
  // The focus goes back to "⋯", whatever had it in the dialog: a browser would give it back to what had it when the dialog
  // opened, and that may have been a field in it (the reason for taking something down has it at once).
  const close = () => {
    setDialog(null)
    more.current?.focus()
  }
  const groups = itemMenuGroups(props, setDialog, choice)

  return (
    <>
      <MenuButton label="More actions" icon={<Ellipsis className="size-5" strokeWidth={2} aria-hidden />} groups={groups} buttonRef={more} className={className} />
      {reportable && <ReportDialog open={dialog === 'report'} onClose={close} prompt={reportable} />}
      <DeleteItemDialog open={dialog === 'delete'} onClose={close} item={item} onDeleted={onDeleted} />
      {isAdmin && (
        <>
          <CreditDialog open={dialog === 'credit'} onClose={close} item={item} credit={credit} />
          <ImagesDialog open={dialog === 'images'} onClose={close} item={item} />
          {item.kind === 'prompt' ? (
            <TakeDownPromptDialog open={dialog === 'takedown'} onClose={close} promptId={item.id} title={item.title} onRemoved={onTakenDown} />
          ) : (
            <TakeDownSkillDialog open={dialog === 'takedown'} onClose={close} skillId={item.id} name={item.title} onRemoved={onTakenDown} />
          )}
        </>
      )}
    </>
  )
}
