import { Bookmark, LayoutGrid, Plus, TrendingUp, User } from 'lucide-react'
import { NavLink } from 'react-router'
import { cn } from '@/lib/cn'

const TABS = [
  { to: '/', label: 'Prompts', icon: LayoutGrid, end: true },
  { to: '/trending', label: 'Trending', icon: TrendingUp },
  { to: '/share', label: 'Share', icon: Plus, primary: true },
  { to: '/saved', label: 'Saved', icon: Bookmark },
  { to: '/profile', label: 'Profile', icon: User },
]

/** On phones and tablets, instead of the sidebar: the same places, in a bar that floats a little above the bottom edge. */
export function MobileTabBar() {
  return (
    <nav
      data-bar="bottom"
      aria-label="Main"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-2.5 pb-[calc(env(safe-area-inset-bottom)+8px)] lg:hidden"
    >
      <ul className="pointer-events-auto mx-auto grid h-[62px] max-w-[540px] grid-cols-5 rounded-[20px] border border-line-2 bg-raised/90 shadow-[0_12px_32px_-12px_rgb(0_0_0/0.7)] backdrop-blur-md">
        {TABS.map(({ to, label, icon: Icon, end, primary }) => (
          <li key={to} className="grid">
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center justify-center gap-1 rounded-[18px] text-[11px] font-medium transition-colors',
                  isActive ? 'text-fg' : 'text-muted hover:text-fg-2',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {primary ? (
                    <span className="grid size-9 place-items-center rounded-full bg-accent text-accent-ink shadow-ember-cta">
                      <Icon className="size-[19px]" strokeWidth={2.4} aria-hidden />
                    </span>
                  ) : (
                    <Icon className={cn('size-[21px]', isActive && 'text-accent')} strokeWidth={1.8} aria-hidden />
                  )}
                  <span className={primary ? 'sr-only' : undefined}>{label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
