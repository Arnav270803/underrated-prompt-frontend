import { Layers, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router'
import { LogoMark } from '@/components/brand/Logo'
import { cn } from '@/lib/cn'
import { useIsAdmin } from '@/lib/hooks/queries'
import { LiveCounters } from './LiveCounters'
import { SearchBox } from './SearchBox'

const PILL = 'inline-flex h-8 items-center gap-1.5 rounded-full border px-2 text-[13px] font-semibold transition-colors hover:text-fg'

export function TopBar() {
  const [scrolled, setScrolled] = useState(false)
  const { isAdmin } = useIsAdmin()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      data-bar="top"
      className={cn(
        'sticky top-0 z-30 border-b bg-ink/85 backdrop-blur-md transition-colors duration-200',
        scrolled ? 'border-line' : 'border-transparent',
      )}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 px-3 py-3 lg:h-[66px] lg:gap-x-4 lg:flex-nowrap lg:py-0 lg:pl-6 lg:pr-[17px]">
        <Link to="/" className="lg:hidden" aria-label="Underrated Prompts home">
          <LogoMark className="size-8" />
        </Link>
        <LiveCounters className="text-[14px] lg:text-[15px]" />
        {/* Phones have no sidebar, and their tab bar no room: the way to the skills, and the admin's to the review queue. */}
        <div className="ml-auto flex shrink-0 items-center gap-1.5 lg:hidden">
          {/* Icons only where there's no room for more: they stay on the counters' row. */}
          <NavLink to="/skills" title="Skills" className={({ isActive }) => cn(PILL, isActive ? 'border-accent/60 text-fg' : 'border-line-2 text-fg-2')}>
            <Layers className="size-4 text-accent" aria-hidden />
            <span className={isAdmin ? 'max-[500px]:sr-only' : 'max-[400px]:sr-only'}>Skills</span>
          </NavLink>
          {/* (Only the admin sees this one.) */}
          {isAdmin && (
            <Link to="/admin" title="Admin: review queue" className={cn(PILL, 'border-line-2 text-fg-2')}>
              <ShieldCheck className="size-4 text-accent" aria-hidden />
              <span className="max-[500px]:sr-only">Admin</span>
            </Link>
          )}
        </div>
        <div className="order-last w-full lg:order-none lg:ml-auto lg:w-[518px] lg:max-w-[46%]">
          <SearchBox />
        </div>
      </div>
    </header>
  )
}
