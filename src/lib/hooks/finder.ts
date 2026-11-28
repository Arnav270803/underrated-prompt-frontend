import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { api } from '../api'
import type { Prompt, TypeFilter } from '../api/types'
import { type FinderAnswers, MAKE_BY_ID, type MakeId, pickSurprise } from '../finder'
import { promptPath } from '../prompt-utils'
import { qk } from './keys'
import { knownIds } from './local'

/** How the finder was opened: the answers so far, and the question to start at. */
export interface FinderOpening {
  answers: FinderAnswers
  step: number
}

/**
 * The finder is open when the current history entry says so, on whatever page it was opened from. So Back (the
 * phone's back gesture too) closes it, and closing it goes back.
 */
export function useFinder() {
  const location = useLocation()
  const navigate = useNavigate()
  const { pathname, search, hash } = location
  const opening = (location.state as { finder?: FinderOpening } | null)?.finder ?? null

  const open = useCallback(
    (answers: FinderAnswers = {}, step = 0) => {
      const finder: FinderOpening = { answers, step }
      void navigate({ pathname, search, hash }, { state: { finder }, preventScrollReset: true })
    },
    [navigate, pathname, search, hash],
  )
  const close = useCallback(() => void navigate(-1), [navigate])

  return { opening, open, close }
}

/** Takes turns: the best of each list first. */
function interleave(lists: Prompt[][]): Prompt[] {
  const longest = Math.max(0, ...lists.map((list) => list.length))
  return Array.from({ length: longest }, (_, i) => lists.flatMap((list) => list[i] ?? [])).flat()
}

/** Shown this visit, so asking twice gives two different prompts. */
const surprised = new Set<string>()

/**
 * "Surprise me": opens one of the most underrated prompts this browser hasn't saved, liked or copied. Reads the
 * first page of the Underrated list (of that kind, if the first question was answered). `problem` says what went
 * wrong, for showing next to the button (a toast would be behind the finder).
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
        let candidates = make ? await underrated(MAKE_BY_ID[make].types) : []
        if (!candidates.length) candidates = await underrated(['all'])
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
