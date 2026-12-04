import { Layers, Search, ShieldCheck, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router'
import { LogoMark } from '@/components/brand/Logo'
import { cn } from '@/lib/cn'
import { useIsAdmin } from '@/lib/hooks/queries'
import { LiveCounters } from './LiveCounters'
import { SearchBox } from './SearchBox'

/** A round button with a sign and no word, in the bar of a phone or a tablet. */
const ICON = 'grid size-10 shrink-0 place-items-center rounded-full text-fg-2 transition-colors hover:bg-white/[0.06] hover:text-fg'

/**
 * Along the top. Wide screens: the counters of who is here, quietly, and the search. Narrower ones (they have no sidebar): the
 * logo, the counters (not on a phone: the home page has them), and three signs on the right: the skills, the admin's queue
 * (the admin's only) and the search, which opens under them, and stays open while there is something searched for.
 */
export function TopBar() {
  const [scrolled, setScrolled] = useState(false)
  const [searching, setSearching] = useState(false)
  const { isAdmin } = useIsAdmin()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const query = pathname === '/' ? (params.get('q') ?? '') : ''
  const open = searching || query !== ''
  const openSearch = useCallback(() => setSearching(true), [])

  // Somewhere else, the search that was opened (and is empty) is closed again.
  useEffect(() => setSearching(false), [pathname])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const closeSearch = () => {
    setSearching(false)
    if (!query) return
    const next = new URLSearchParams(params)
    next.delete('q')
    const search = next.toString()
    navigate({ pathname: '/', search: search ? `?${search}` : '' }, { replace: true })
  }

  return (
    <header
      data-bar="top"
      className={cn(
        'sticky top-0 z-30 border-b bg-ink/85 backdrop-blur-md transition-colors duration-200',
        scrolled ? 'border-line' : 'border-transparent',
      )}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 lg:h-[66px] lg:flex-nowrap lg:gap-x-4 lg:py-0 lg:pl-6 lg:pr-[17px]">
        <Link to="/" className="rounded-[9px] lg:hidden" aria-label="Underrated Prompts home">
          <LogoMark className="size-9" />
        </Link>
        <LiveCounters className="max-sm:hidden" />
        <div className="ml-auto flex shrink-0 items-center gap-0.5 lg:hidden">
          {/* Phones have no sidebar, and their tab bar no room: the way to the skills, and the admin's to the review queue. */}
          <NavLink to="/skills" aria-label="Skills" title="Skills" className={({ isActive }) => cn(ICON, isActive && 'text-accent')}>
            <Layers className="size-[21px]" strokeWidth={1.8} aria-hidden />
          </NavLink>
          {isAdmin && (
            <Link to="/admin" aria-label="Admin: review queue" title="Admin: review queue" className={ICON}>
              <ShieldCheck className="size-[21px]" strokeWidth={1.8} aria-hidden />
            </Link>
          )}
          <button
            type="button"
            aria-label={open ? 'Close search' : 'Search'}
            title={open ? 'Close search' : 'Search'}
            aria-expanded={open}
            aria-controls="site-search"
            onClick={() => (open ? closeSearch() : setSearching(true))}
            className={ICON}
          >
            {open ? <X className="size-[21px]" strokeWidth={1.8} aria-hidden /> : <Search className="size-[21px]" strokeWidth={1.8} aria-hidden />}
          </button>
        </div>
        <div id="site-search" className={cn('w-full lg:ml-auto lg:block lg:w-[460px] lg:max-w-[42%]', !open && 'max-lg:hidden')}>
          <SearchBox focusNow={searching} onSlash={openSearch} />
        </div>
      </div>
    </header>
  )
}
