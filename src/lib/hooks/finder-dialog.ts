import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../api'
import type { Prompt, TypeFilter } from '../api/types'
import { DEFAULT_SORT } from '../catalog'
import { MAKE_BY_ID, type MakeId, pickSurprise, toolsIn } from '../finder'
import { promptPath } from '../prompt-utils'
import { qk } from './keys'
import { knownIds } from './local'

/* ---------------------------------------------------------------- the tools on offer */

const typesOf = (make: MakeId | undefined): readonly TypeFilter[] => (make ? MAKE_BY_ID[make].types : ['all'])

/** Pages of each list read for the tools. 100 prompts of a kind name every tool in real use. */
const TOOL_PAGES = 5

/** The tools the published prompts of a kind name, most used first. Reads the same feed files as the grid. */
export function useFinderTools(make: MakeId | undefined) {
  return useQuery({
    queryKey: qk.finderTools(make ?? 'all'),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const read = (type: TypeFilter, page: number) => api.getFeed({ sort: DEFAULT_SORT, type, page })
      const lists = await Promise.all(
        typesOf(make).map(async (type) => {
          const first = await read(type, 1)
          const pages = first.nextPage ? Math.min(TOOL_PAGES, Math.ceil(first.total / first.items.length)) : 1
          const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => read(type, i + 2)))
          return [first, ...rest].flatMap((page) => page.items)
        }),
      )
      return toolsIn(lists.flat())
    },
  })
}

/* ---------------------------------------------------------------- surprise me */

/** Takes turns: the best of each list first. */
function interleave(lists: Prompt[][]): Prompt[] {
  const longest = Math.max(0, ...lists.map((list) => list.length))
  return Array.from({ length: longest }, (_, i) => lists.flatMap((list) => list[i] ?? [])).flat()
}

/** Shown this visit, so asking twice gives two different prompts. */
const surprised = new Set<string>()

/**
 * "Surprise me": opens one of the most underrated prompts this browser doesn't know. Reads the first page of the
 * Underrated feed (of that kind, if the first question was answered). `problem` says what went wrong, for showing
 * next to the button (a toast would be behind the finder).
 */
export function useSurprise() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const surprise = useCallback(
    async (make?: MakeId, options: { replace?: boolean } = {}) => {
      const underrated = async (types: readonly TypeFilter[]) =>
        interleave(await Promise.all(types.map(async (type) => (await api.getFeed({ sort: 'underrated', type, page: 1 })).items)))
      setPending(true)
      setProblem(null)
      try {
        let candidates = await underrated(typesOf(make))
        if (!candidates.length && make) candidates = await underrated(['all'])
        const prompt = pickSurprise(candidates, new Set([...knownIds(), ...surprised]))
        if (!prompt) {
          setProblem('There are no prompts yet. Be the first to share one.')
          return
        }
        surprised.add(prompt.id)
        // The list already has the full prompt, so it opens at once.
        queryClient.setQueryData(qk.prompt(prompt.id), (prev: Prompt | undefined) => prev ?? prompt)
        void navigate(promptPath(prompt), { replace: options.replace })
      } catch {
        setProblem("Couldn't pick one. Check your connection and try again.")
      } finally {
        setPending(false)
      }
    },
    [queryClient, navigate],
  )

  return { surprise, pending, problem }
}
