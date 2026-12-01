/** Takes something deleted out of every list that was read already. Pure but for the cache: tested by test/delete.test.ts. */
import type { InfiniteData, QueryClient } from '@tanstack/react-query'
import type { CreatorPage, CurationItem, FeedPage, Prompt, QueueItem, ReportItem, SearchIndex, Skill, SkillSubmission, Submission } from '../api/types'
import { summarize } from '../creator'
import { qk } from './keys'

export function dropFromLists(queryClient: QueryClient, id: string): void {
  const without = <T extends { id: string }>(items: T[]): T[] => (items.some((item) => item.id === id) ? items.filter((item) => item.id !== id) : items)
  const update = <T>(queryKey: readonly unknown[], change: (data: T) => T) =>
    queryClient.setQueriesData<T>({ queryKey }, (data) => (data === undefined ? data : change(data)))

  update<InfiniteData<FeedPage>>(['feed'], (feed) => {
    if (!feed.pages.some((page) => page.items.some((item) => item.id === id))) return feed
    // (Every page says how many there are in all.)
    return { ...feed, pages: feed.pages.map((page) => ({ ...page, items: without(page.items), total: Math.max(0, page.total - 1) })) }
  })
  for (const key of ['trending', 'related', 'skills', 'my-submissions', 'my-skills', 'admin-choice']) {
    update<Array<Prompt | Skill | Submission | SkillSubmission | CurationItem>>([key], without)
  }
  update<SearchIndex>(qk.searchIndex, (index) => ({ ...index, items: without(index.items) }))
  update<CreatorPage>(['creator'], (page) => {
    const prompts = without(page.prompts)
    const skills = without(page.skills)
    if (prompts === page.prompts && skills === page.skills) return page
    return { ...page, prompts, skills, ...(prompts !== page.prompts && summarize(prompts)) }
  })
  update<QueueItem[]>(qk.queue, (queue) => queue.filter(({ submission }) => submission.id !== id))
  update<ReportItem[]>(qk.reports, (reports) => reports.filter(({ prompt }) => prompt.id !== id))
  // It is made from the search index: put together again when the next search needs it.
  queryClient.removeQueries({ queryKey: qk.searchEngine, type: 'inactive' })
  void queryClient.invalidateQueries({ queryKey: qk.searchEngine })
}
