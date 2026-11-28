import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { api } from '../api'
import type { Prompt, TypeFilter } from '../api/types'
import { DEFAULT_SORT } from '../catalog'
import { type FinderAnswers, MAKE_BY_ID, type MakeId, pickSurprise, toolsIn } from '../finder'
import { promptPath } from '../prompt-utils'
import { qk } from './keys'
import { knownIds } from './local'

/* ---------------------------------------------------------------- open and closed */

/** How the finder was opened: the answers so far, and the question to start at. */
export interface FinderOpening {
  answers: FinderAnswers
  step: number
  /** It has a history entry of its own (opened from a page), so closing it goes back. */
  pushed?: boolean
}

/**
 * The finder is open when the current history entry says so. So Back (the phone's back gesture too) closes it, and
 * closing it goes back. A link straight to the finder (/find) has nothing to go back to: closing just removes it.
 */
export function useFinder() {
  const location = useLocation()
  const navigate = useNavigate()
  const { pathname, search, hash } = location
  const opening = (location.state as { finder?: FinderOpening } | null)?.finder ?? null
  const pushed = opening?.pushed === true

  const open = useCallback(
    (answers: FinderAnswers = {}, step = 0) => {
      const finder: FinderOpening = { answers, step, pushed: true }
      void navigate({ pathname, search, hash }, { state: { finder }, preventScrollReset: true })
    },
    [navigate, pathname, search, hash],
  )
  const close = useCallback(() => {
    if (pushed) void navigate(-1)
    else void navigate({ pathname, search, hash }, { replace: true, preventScrollReset: true })
  }, [navigate, pushed, pathname, search, hash])

  return { opening, open, close }
}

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
