import { Bookmark, Layers, LayoutGrid, Plus, ShieldCheck, TrendingUp, User, type LucideIcon } from 'lucide-react'
import { Link, NavLink } from 'react-router'
import { LogoMark, Wordmark } from '@/components/brand/Logo'
import { cn } from '@/lib/cn'
import { useIsAdmin } from '@/lib/hooks/queries'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Prompts', icon: LayoutGrid, end: true },
  { to: '/trending', label: 'Trending', icon: TrendingUp },
  { to: '/skills', label: 'Skills', icon: Layers },
  { to: '/saved', label: 'Saved', icon: Bookmark },
  { to: '/profile', label: 'Profile', icon: User },
]

/** Shown only to the admin (the server says so; it also refuses everyone else on every admin request). */
export const ADMIN_NAV_ITEM: NavItem = { to: '/admin', label: 'Admin', icon: ShieldCheck }

export function Sidebar() {
  const { isAdmin } = useIsAdmin()
  const items = isAdmin ? [...NAV_ITEMS, ADMIN_NAV_ITEM] : NAV_ITEMS
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[228px] flex-col border-r border-line/60 bg-ink-2 lg:flex">
      <Link to="/" className="flex items-center gap-[15px] px-[22px] pt-[20px] outline-offset-4" aria-label="Underrated Prompts home">
        <LogoMark className="size-[42px]" />
        <Wordmark />
      </Link>

      <div className="min-h-6 flex-1" />

      <nav aria-label="Main" className="flex flex-col gap-1 px-4">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'relative flex h-[44px] items-center gap-[19px] rounded-[10px] px-[17px] text-[16px] transition-[background-color,color,box-shadow] duration-150',
                // The ember: a warm fill, a soft glow and a lit edge on the page you're on.
                isActive
                  ? "bg-accent/[0.09] font-semibold text-fg shadow-ember before:absolute before:inset-y-2 before:-left-4 before:w-[3px] before:rounded-r-full before:bg-accent before:content-['']"
                  : 'font-medium text-fg-2 hover:bg-white/[0.035] hover:text-fg',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon className={cn('size-[22px]', isActive && 'text-accent')} strokeWidth={1.7} aria-hidden />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="h-[92px] shrink" />

      <div className="px-4 pb-[31px]">
        <Link
          to="/share"
          className="flex h-[47px] items-center justify-center gap-[10px] rounded-[9px] bg-accent text-[16px] font-semibold text-accent-ink shadow-ember-cta transition-colors duration-150 hover:bg-accent-2 active:scale-[0.99]"
        >
          <Plus className="size-[20px]" strokeWidth={2.4} aria-hidden />
          Share a prompt
        </Link>
      </div>
    </aside>
  )
}
