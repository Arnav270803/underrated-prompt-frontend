import { type ComponentType, useEffect } from 'react'
import type { RouteObject } from 'react-router'
import { DetailSkeleton } from './components/detail/skeleton'
import { FinderLink } from './components/finder/Finder'
import { AppShell } from './components/layout/AppShell'
import { FormSkeleton, ProfileSkeleton, SavedSkeleton, SkillsSkeleton, TrendingSkeleton } from './components/skeletons'
import { busy } from './lib/busy'
import PromptsPage from './pages/PromptsPage'
import { RouteError } from './pages/RouteError'

/**
 * Pages other than the home grid are split into their own chunks and loaded on demand. While the first page that is opened
 * still loads its code, its skeleton is in its place, in the shell that is there already. (From one page to another, the
 * page before stays, with the line across the top: TopProgress.)
 */
const page = (load: () => Promise<{ default: ComponentType }>, Skeleton: ComponentType = FormSkeleton) => ({
  lazy: async () => ({ Component: (await load()).default }),
  HydrateFallback: function Waiting() {
    useEffect(() => busy.hold(), [])
    return <Skeleton />
  },
})

const Nothing = () => null
const PromptFallback = () => <DetailSkeleton kind="prompt" />
const SkillFallback = () => <DetailSkeleton kind="skill" />

export const routes: RouteObject[] = [
  {
    path: '/',
    Component: AppShell,
    ErrorBoundary: RouteError,
    // (Every page that has to load has its own.)
    HydrateFallback: Nothing,
    children: [
      { index: true, Component: PromptsPage },
      { path: 'trending', ...page(() => import('./pages/TrendingPage'), TrendingSkeleton) },
      { path: 'find', Component: FinderLink },
      { path: 'p/:slug', ...page(() => import('./pages/PromptPage'), PromptFallback) },
      { path: 'u/:handle', ...page(() => import('./pages/CreatorPage'), ProfileSkeleton) },
      { path: 'skills', ...page(() => import('./pages/SkillsPage'), SkillsSkeleton) },
      { path: 'skills/:slug', ...page(() => import('./pages/SkillPage'), SkillFallback) },
      { path: 'saved', ...page(() => import('./pages/SavedPage'), SavedSkeleton) },
      { path: 'profile', ...page(() => import('./pages/ProfilePage')) },
      { path: 'share', ...page(() => import('./pages/SharePage')) },
      { path: 'share/:id', ...page(() => import('./pages/SharePage')) },
      { path: 'share/skill', ...page(() => import('./pages/ShareSkillPage')) },
      { path: 'share/skill/:id', ...page(() => import('./pages/ShareSkillPage')) },
      { path: 'admin', ...page(() => import('./pages/AdminPage')) },
      { path: 'auth/callback', ...page(() => import('./pages/AuthCallbackPage'), Nothing) },
      { path: '*', ...page(() => import('./pages/NotFoundPage'), Nothing) },
    ],
  },
]
