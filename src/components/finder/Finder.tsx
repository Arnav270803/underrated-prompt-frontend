import { lazy, Suspense } from 'react'
import { Link } from 'react-router'
import { Compass } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useFinder } from '@/lib/hooks/finder'

/** Loaded when someone opens the finder (or is about to), so it costs the first page nothing. */
const loadDialog = () => import('./FinderDialog')
const FinderDialog = lazy(loadDialog)
const preload = () => void loadDialog()

/** "Not sure what you need?": opens the finder over the page. A link, so it also opens in a new tab (/find). */
export function FinderButton({ className }: { className?: string }) {
  const { open } = useFinder()
  return (
    <Link
      to="/find"
      aria-haspopup="dialog"
      title="Answer three quick questions and find a prompt that fits"
      onPointerEnter={preload}
      onFocus={preload}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        open()
      }}
      className={cn(
        'inline-flex h-[42px] shrink-0 items-center gap-2 whitespace-nowrap rounded-[10px] border border-accent/45 px-3.5 text-[14px] font-medium text-fg transition-colors duration-150 hover:border-accent hover:bg-accent/[0.07] xl:px-4',
        className,
      )}
    >
      <Compass className="size-[18px] text-accent xl:hidden" strokeWidth={2} aria-hidden />
      <span>
        Not sure<span className="hidden xl:inline"> what you need</span>?
      </span>
    </Link>
  )
}

/** The finder itself, over whatever page it was opened from. */
export function FinderHost() {
  const { opening, close } = useFinder()
  if (!opening) return null
  return (
    <Suspense fallback={null}>
      <FinderDialog opening={opening} onClose={close} />
    </Suspense>
  )
}
