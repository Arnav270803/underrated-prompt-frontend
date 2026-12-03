import type { FeedScope, ItemRef, SortKey, TrendWindow } from '../api/types'

export const qk = {
  feed: (sort: SortKey, type: FeedScope) => ['feed', sort, type] as const,
  trending: (window: TrendWindow) => ['trending', window] as const,
  prompt: (id: string) => ['prompt', id] as const,
  related: (id: string) => ['related', id] as const,
  searchIndex: ['search-index'] as const,
  searchEngine: ['search-engine'] as const,
  skills: ['skills'] as const,
  skill: (id: string) => ['skill', id] as const,
  finderTools: (make: string) => ['finder-tools', make] as const,
  siteStats: ['site-stats'] as const,
  creator: (handle: string) => ['creator', handle] as const,
  me: (userId: string | undefined) => ['me', userId] as const,
  mySubmissions: (userId: string | undefined) => ['my-submissions', userId] as const,
  mySkills: (userId: string | undefined) => ['my-skills', userId] as const,
  queue: ['admin-queue'] as const,
  reports: ['admin-reports'] as const,
  avatars: ['admin-avatars'] as const,
  visitorSources: ['admin-visitors'] as const,
  curation: (query: string) => ['admin-choice', query] as const,
  itemImages: ({ kind, id }: ItemRef) => ['admin-images', kind, id] as const,
}

/** Everything that shows published prompts and skills; refreshed after an approval, a removal or the admin's pick. */
export const PUBLIC_DATA_KEYS = [['feed'], ['trending'], ['related'], ['search-index'], ['search-engine'], ['creator'], ['finder-tools'], ['skills']]
