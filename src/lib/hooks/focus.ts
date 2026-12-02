import { type RefObject, useEffect, useRef } from 'react'

/**
 * A list that lost a row with the focus in it (a deleted one): the list gets the focus, not nothing. Only once that row is gone
 * can it: while the question about it is open, nothing outside the question may have the focus.
 */
export function useFocusWhenShorter<T extends HTMLElement>(count: number): RefObject<T | null> {
  const list = useRef<T>(null)
  const before = useRef(count)
  useEffect(() => {
    const lost = !document.activeElement || document.activeElement === document.body
    if (count < before.current && lost) list.current?.focus({ preventScroll: true })
    before.current = count
  }, [count])
  return list
}
