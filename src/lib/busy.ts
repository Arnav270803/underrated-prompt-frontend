/**
 * What a page waits for that is neither a navigation nor a read: its code, when it is the first page that is opened. The line
 * across the top (TopProgress) watches this as well.
 */
let holders = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())

export const busy = {
  get: () => holders > 0,
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  /** Returns what ends it. */
  hold() {
    holders += 1
    emit()
    let held = true
    return () => {
      if (!held) return
      held = false
      holders -= 1
      emit()
    }
  },
}
