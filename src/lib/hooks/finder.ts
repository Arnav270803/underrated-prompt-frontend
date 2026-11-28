import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { FinderAnswers } from '../finder'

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
