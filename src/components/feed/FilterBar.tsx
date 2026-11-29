import { Check, ChevronDown, Search } from 'lucide-react'
import { AnimatePresence, m } from 'motion/react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { AdminChoiceChip } from '@/components/choice/AdminChoice'
import { FinderChip } from '@/components/finder/Finder'
import { StatsToggle } from '@/components/prompt/stats'
import type { SortKey, TypeFilter } from '@/lib/api/types'
import { PROMPT_TYPES, SORT_BY_ID, SORTS } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import type { FinderAnswers } from '@/lib/finder'

interface FilterBarProps {
  /** null: the finder's first answer chose the kind instead. */
  type: TypeFilter | null
  /** Only what the admin picked. */
  choice: boolean
  sort: SortKey
  searching: boolean
  answers: FinderAnswers
  onType: (type: TypeFilter) => void
  onChoice: () => void
  onSort: (sort: SortKey) => void
  onFinder: () => void
  onClearFinder: () => void
}

const CHIPS: Array<{ id: TypeFilter; label: string }> = [{ id: 'all', label: 'All' }, ...PROMPT_TYPES.map(({ id, label }) => ({ id, label }))]

/** All, and every type. `counts`: how many there are of each. */
export function TypeChips({
  label,
  type,
  onType,
  counts,
}: {
  label: string
  type: TypeFilter | null
  onType: (type: TypeFilter) => void
  counts?: Record<TypeFilter, number>
}) {
  return (
    <div role="tablist" aria-label={label} className="flex items-center gap-[6px]">
      {CHIPS.map((chip) => {
        const active = chip.id === type
        const Icon = chip.id === 'all' ? null : PROMPT_TYPES.find((t) => t.id === chip.id)?.icon
        return (
          <button
            key={chip.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onType(chip.id)}
            className={cn(
              'flex h-[31px] shrink-0 items-center gap-1.5 rounded-full border px-[12px] text-[13px] font-medium transition-colors duration-150',
              active
                ? 'border-transparent bg-fg text-ink'
                : 'border-line bg-card text-fg-2 hover:border-line-2 hover:text-fg',
            )}
          >
            {Icon && <Icon className="size-[14px]" strokeWidth={2} aria-hidden />}
            {chip.label}
            {counts && <span className={cn('tabular-nums', active ? 'opacity-70' : 'text-muted')}>{counts[chip.id]}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** A row of chips that scrolls sideways where there's no room for all of them. */
export function ChipRow({ children }: { children: ReactNode }) {
  return <div className="no-scrollbar fade-right -mx-1 -my-1 flex min-w-0 flex-1 items-center gap-[6px] overflow-x-auto py-1 pl-1 pr-[22px]">{children}</div>
}

/**
 * The slim row above the grid: what the admin picked and the type chips on the left; the finder, the cards' numbers and
 * the sort menu on the right. On phones all of it but the sort menu is in the row and scrolls with it.
 */
export function FilterBar({ type, choice, sort, searching, answers, onType, onChoice, onSort, onFinder, onClearFinder }: FilterBarProps) {
  const finder = { answers, onOpen: onFinder, onClear: onClearFinder }
  return (
    <div className="flex items-center gap-2 pb-[11px] sm:gap-3">
      <ChipRow>
        <FinderChip {...finder} className="lg:hidden" />
        <AdminChoiceChip pressed={choice} onToggle={onChoice} />
        <StatsToggle className="sm:hidden" />
        <TypeChips label="Prompt type" type={type} onType={onType} />
      </ChipRow>
      <FinderChip {...finder} className="max-lg:hidden" />
      <StatsToggle className="max-sm:hidden" />
      {searching ? (
        <span className="flex h-[31px] shrink-0 items-center gap-2 rounded-full border border-line px-3 text-[13px] font-medium text-muted">
          <Search className="size-[14px]" aria-hidden />
          Best match
        </span>
      ) : (
        <SortMenu sort={sort} onSort={onSort} />
      )}
    </div>
  )
}

export function SortMenu({ sort, onSort }: { sort: SortKey; onSort: (sort: SortKey) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const current = SORT_BY_ID[sort]
  const CurrentIcon = current.icon

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Sort: ${current.label}`}
        onClick={() => setOpen((o) => !o)}
        className="flex h-[31px] items-center gap-2 rounded-full border border-line bg-card pl-3 pr-2.5 text-[13px] font-medium text-fg-2 transition-colors hover:border-line-2 hover:text-fg"
      >
        <CurrentIcon className="size-[14px] text-accent" strokeWidth={2.2} aria-hidden />
        <span className="hidden sm:inline">{current.label}</span>
        <ChevronDown className={cn('size-3.5 text-muted transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      <AnimatePresence>
        {open && (
          <m.ul
            role="listbox"
            aria-label="Sort prompts"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 top-[38px] z-30 w-64 origin-top-right rounded-xl border border-line-2 bg-raised p-1.5 shadow-[0_18px_50px_-12px_rgb(0_0_0/0.85)]"
          >
            {SORTS.map((option) => {
              const Icon = option.icon
              const active = option.id === sort
              return (
                <li key={option.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      onSort(option.id)
                      setOpen(false)
                    }}
                    className={cn('flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors', active ? 'bg-white/[0.05]' : 'hover:bg-white/[0.04]')}
                  >
                    <Icon className={cn('mt-0.5 size-4 shrink-0', active ? 'text-accent' : 'text-muted')} strokeWidth={2} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] font-semibold text-fg">{option.label}</span>
                      <span className="block text-[12px] text-muted">{option.hint}</span>
                    </span>
                    {active && <Check className="mt-0.5 size-4 text-accent" aria-hidden />}
                  </button>
                </li>
              )
            })}
          </m.ul>
        )}
      </AnimatePresence>
    </div>
  )
}
