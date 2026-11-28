import { Compass, X } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { cn } from '@/lib/cn'
import { describeAnswers, type FinderAnswers, hasAnswers, parseAnswers, withAnswers } from '@/lib/finder'
import { type FinderOpening, useFinder } from '@/lib/hooks/finder'

/** Loaded when someone opens the finder (or is about to), so it costs the first page nothing. */
const loadDialog = () => import('./FinderDialog')
const FinderDialog = lazy(loadDialog)
const preload = () => void loadDialog()

interface FinderChipProps {
  answers: FinderAnswers
  onOpen: () => void
  onClear: () => void
  className?: string
}

/** In the filter row: "Not sure what you need?" opens the finder. Once it filters the grid, it says so and can be removed. */
export function FinderChip({ answers, onOpen, onClear, className }: FinderChipProps) {
  if (!hasAnswers(answers))
    return (
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={onOpen}
        onPointerEnter={preload}
        onFocus={preload}
        className={cn(
          'flex h-[31px] shrink-0 items-center whitespace-nowrap rounded-full border border-accent/55 px-[12px] text-[13px] font-medium text-fg transition-colors duration-150 hover:border-accent hover:bg-accent/[0.08]',
          className,
        )}
      >
        Not sure what you need?
      </button>
    )

  return (
    <span className={cn('flex h-[31px] shrink-0 items-center rounded-full border border-accent bg-accent/[0.12] text-[13px] font-medium text-fg', className)}>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`Finder: ${describeAnswers(answers)}. Change your answers`}
        onClick={onOpen}
        onPointerEnter={preload}
        onFocus={preload}
        className="flex h-full items-center gap-1.5 rounded-l-full pl-[11px] pr-1"
      >
        <Compass className="size-[14px] text-accent" strokeWidth={2.2} aria-hidden />
        Finder
      </button>
      <button
        type="button"
        aria-label="Remove the finder filter"
        onClick={onClear}
        className="grid h-full w-[30px] place-items-center rounded-r-full text-fg-2 transition-colors hover:text-fg"
      >
        <X className="size-3.5" strokeWidth={2.4} aria-hidden />
      </button>
    </span>
  )
}

/** The finder itself, over the page it was opened from. */
export function FinderHost() {
  const { opening, close } = useFinder()
  if (!opening) return null
  return (
    <Suspense fallback={null}>
      <FinderDialog opening={opening} onClose={close} />
    </Suspense>
  )
}

/** /find: a link that opens the finder, and (with answers in it) the address its results first had. */
export function FinderLink() {
  const [params] = useSearchParams()
  const answers = parseAnswers(params)
  const finder: FinderOpening = { answers: {}, step: 0 }
  const search = withAnswers(new URLSearchParams(), answers).toString()
  return <Navigate replace to={{ pathname: '/', search }} state={hasAnswers(answers) ? null : { finder }} />
}
