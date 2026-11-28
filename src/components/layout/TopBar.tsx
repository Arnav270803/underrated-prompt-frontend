import { ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { LogoMark } from '@/components/brand/Logo'
import { FinderButton } from '@/components/finder/Finder'
import { cn } from '@/lib/cn'
import { useIsAdmin } from '@/lib/hooks/queries'
import { LiveCounters } from './LiveCounters'
import { SearchBox } from './SearchBox'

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
      className={cn(
        'sticky top-0 z-30 border-b bg-ink/85 backdrop-blur-md transition-colors duration-200',
        scrolled ? 'border-line' : 'border-transparent',
      )}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-3 py-3 lg:h-[66px] lg:flex-nowrap lg:py-0 lg:pl-6 lg:pr-[17px]">
        <Link to="/" className="lg:hidden" aria-label="Underrated Prompts home">
          <LogoMark className="size-8" />
        </Link>
        <LiveCounters className="text-[14px] lg:text-[15px]" />
        {/* Phones have no sidebar: the admin's way to the review queue (only the admin sees it). */}
        {isAdmin && (
          <Link
            to="/admin"
            title="Admin: review queue"
            className="ml-auto inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-line-2 px-2.5 text-[13px] font-semibold text-fg-2 transition-colors hover:text-fg lg:hidden"
          >
            <ShieldCheck className="size-4 text-accent" aria-hidden />
            {/* Icon only on the narrowest phones, so it stays on the counters' row. */}
            <span className="max-[400px]:sr-only">Admin</span>
          </Link>
        )}
        <div className="order-last flex w-full min-w-0 items-center gap-2.5 lg:order-none lg:w-auto lg:flex-1 lg:justify-end">
          <div className="min-w-0 flex-1 lg:max-w-[518px]">
            <SearchBox />
          </div>
          <FinderButton />
        </div>
      </div>
    </header>
  )
}
