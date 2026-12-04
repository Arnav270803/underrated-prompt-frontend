import { useLayoutEffect } from 'react'
import { type Location, Outlet, ScrollRestoration } from 'react-router'
import { FinderHost } from '@/components/finder/Finder'
import { endBoot } from '@/lib/boot'
import { usePresence } from '@/lib/presence'
import { preloadSerif, preloadSerifItalic } from '@/lib/serif'
import { MobileTabBar } from './MobileTabBar'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { TopProgress } from './TopProgress'

/**
 * A page opened afresh has no history key of its own ("default"): its place is remembered by its address, or it
 * would open where another page was left.
 */
const scrollKey = ({ key, pathname, search }: Location) => (key === 'default' ? pathname + search : key)

// Every page has the serif: the name beside the mark (in orange italic, its last word), the cards' titles, the home page's name.
preloadSerif()
preloadSerifItalic()

export function AppShell() {
  usePresence()
  // There is something to see: the loading screen (index.html) goes before this is painted.
  useLayoutEffect(endBoot, [])

  return (
    <div className="min-h-dvh bg-ink">
      <TopProgress />
      <a
        href="#main"
        className="sr-only z-[70] rounded-lg bg-accent px-4 py-2 font-semibold text-accent-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <Sidebar />
      <div className="lg:pl-[228px]">
        <TopBar />
        <main id="main" className="px-2.5 pb-28 pt-[9px] lg:pb-10 lg:pl-[10px] lg:pr-[5px]">
          <Outlet />
        </main>
      </div>
      <MobileTabBar />
      <FinderHost />
      <ScrollRestoration getKey={scrollKey} />
    </div>
  )
}
