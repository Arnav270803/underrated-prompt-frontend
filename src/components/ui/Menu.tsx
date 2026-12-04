/**
 * A button that opens a short menu of actions (the WAI-ARIA menu button): "⋯" on a prompt's or a skill's page.
 *
 * - The button says it has a menu and whether it's open (aria-haspopup, aria-expanded, aria-controls).
 * - Opened, the focus is on its first item (Arrow Up on the button: its last). Arrow Up and Down go round, Home and End
 *   go to the ends, a letter goes to the next item that starts with it.
 * - Esc and Tab close it, and the focus is back on the button. So is it after an item is chosen, before the item does
 *   anything: a dialog it opens gives the focus back to the button when it closes.
 * - A click anywhere else closes it.
 */
import { Check, type LucideIcon } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, type RefObject, useEffect, useId, useRef, useState } from 'react'
import { cn } from '@/lib/cn'

export interface MenuItem {
  /** What it says. */
  label: string
  /** What a screen reader calls it, if more than what it says. */
  name?: string
  icon: LucideIcon
  onSelect: () => void
  /** A switch (menuitemcheckbox): whether it is on. */
  checked?: boolean
  /** Something that can't be undone, or takes something away. */
  danger?: boolean
  /** Under way: it can't be chosen again yet. */
  disabled?: boolean
}

export interface MenuGroup {
  /** Said above the group, and to a screen reader. */
  label?: string
  items: MenuItem[]
}

const ITEMS = '[role="menuitem"],[role="menuitemcheckbox"]'

export function MenuButton({
  label,
  icon,
  groups,
  buttonRef,
  className,
}: {
  /** What the button is called: it has nothing but a sign. */
  label: string
  icon: ReactNode
  groups: MenuGroup[]
  /** The button, for whoever has to give it the focus back (after a dialog that an item opened). */
  buttonRef?: RefObject<HTMLButtonElement | null>
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const own = useRef<HTMLButtonElement>(null)
  const button = buttonRef ?? own
  const menu = useRef<HTMLDivElement>(null)
  /** Where the focus goes once the menu is there. */
  const start = useRef<'first' | 'last'>('first')
  const ids = useId()
  const shown = groups.filter((group) => group.items.length > 0)

  const items = () => [...(menu.current?.querySelectorAll<HTMLElement>(ITEMS) ?? [])]
  const enabled = () => items().filter((item) => item.getAttribute('aria-disabled') !== 'true')

  useEffect(() => {
    if (!open) return
    const list = enabled()
    ;(start.current === 'last' ? list.at(-1) : list[0])?.focus()
    const away = (event: PointerEvent) => {
      const target = event.target as Node
      if (!menu.current?.contains(target) && !button.current?.contains(target)) setOpen(false)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  if (shown.length === 0) return null

  const show = (at: 'first' | 'last') => {
    start.current = at
    setOpen(true)
  }
  const close = () => {
    setOpen(false)
    button.current?.focus()
  }
  const choose = (item: MenuItem) => {
    if (item.disabled) return
    close()
    item.onSelect()
  }

  const onButtonKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      show(event.key === 'ArrowUp' ? 'last' : 'first')
    }
  }

  const onMenuKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const list = enabled()
    const at = list.indexOf(document.activeElement as HTMLElement)
    const go = (index: number) => list[(index + list.length) % list.length]?.focus()
    switch (event.key) {
      case 'ArrowDown':
        go(at + 1)
        break
      case 'ArrowUp':
        go(at < 0 ? -1 : at - 1)
        break
      case 'Home':
        go(0)
        break
      case 'End':
        go(-1)
        break
      case 'Escape':
      case 'Tab':
        close()
        break
      default: {
        // A letter: the next item that starts with it.
        if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return
        const letter = event.key.toLowerCase()
        const next = [...list.slice(at + 1), ...list.slice(0, at + 1)].find((item) => item.textContent?.trim().toLowerCase().startsWith(letter))
        if (!next) return
        next.focus()
      }
    }
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div className={cn('relative', className)}>
      <button
        ref={button}
        type="button"
        id={`${ids}-button`}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${ids}-menu` : undefined}
        onClick={() => (open ? setOpen(false) : show('first'))}
        onKeyDown={onButtonKey}
        className={cn(
          'grid size-10 place-items-center rounded-full text-muted transition-colors hover:bg-white/[0.06] hover:text-fg',
          open && 'bg-white/[0.06] text-fg',
        )}
      >
        {icon}
      </button>
      {open && (
        <div
          ref={menu}
          id={`${ids}-menu`}
          role="menu"
          aria-labelledby={`${ids}-button`}
          onKeyDown={onMenuKey}
          className="menu-in absolute right-0 top-[calc(100%+6px)] z-40 w-60 origin-top-right rounded-xl border border-line-2 bg-raised p-1.5 shadow-[0_18px_50px_-12px_rgb(0_0_0/0.7)]"
        >
          {shown.map((group, g) => (
            <div key={group.label ?? g} role="group" aria-label={group.label}>
              {g > 0 && <div role="separator" className="-mx-1.5 my-1.5 h-px bg-line-2" />}
              {group.label && (
                <p aria-hidden className="px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">
                  {group.label}
                </p>
              )}
              {group.items.map((item) => (
                <Item key={item.label} item={item} onChoose={() => choose(item)} />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Item({ item, onChoose }: { item: MenuItem; onChoose: () => void }) {
  const { label, name, icon: Icon, checked, danger, disabled } = item
  const toggle = checked !== undefined
  return (
    <button
      type="button"
      role={toggle ? 'menuitemcheckbox' : 'menuitem'}
      aria-checked={toggle ? checked : undefined}
      aria-label={name}
      aria-disabled={disabled || undefined}
      tabIndex={-1}
      onClick={onChoose}
      className={cn(
        'flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-[14px] font-medium outline-offset-[-2px] transition-colors hover:bg-white/[0.05] focus:bg-white/[0.05] aria-disabled:opacity-50',
        danger ? 'text-danger-2' : 'text-fg',
      )}
    >
      <Icon className={cn('size-4 shrink-0', danger ? 'text-danger' : 'text-muted')} strokeWidth={2} aria-hidden />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {toggle && <Check className={cn('size-4 shrink-0 text-accent', !checked && 'invisible')} strokeWidth={2.4} aria-hidden />}
    </button>
  )
}
