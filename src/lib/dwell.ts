/**
 * Calls `onSeen` with the ID of whatever stays on screen for `ms` without a break. Only what is on screen has a timer,
 * so a long list costs no more than a screenful.
 *
 * Pure timing, no DOM: tested by test/dwell.test.ts (`npm test`).
 */
export class DwellTracker<Key> {
  readonly #shown = new Map<Key, { id: string; timer?: ReturnType<typeof setTimeout> }>()
  readonly #onSeen: (id: string) => void
  readonly #ms: number
  #paused = false

  constructor(onSeen: (id: string) => void, ms: number) {
    this.#onSeen = onSeen
    this.#ms = ms
  }

  #start(entry: { id: string; timer?: ReturnType<typeof setTimeout> }) {
    entry.timer = setTimeout(() => this.#onSeen(entry.id), this.#ms)
  }

  /** It came on screen. (Told again while it's there: nothing changes.) */
  show(key: Key, id: string): void {
    if (this.#shown.has(key)) return
    const entry = { id }
    this.#shown.set(key, entry)
    if (!this.#paused) this.#start(entry)
  }

  /** It went off screen: if it comes back, its time starts over. */
  hide(key: Key): void {
    clearTimeout(this.#shown.get(key)?.timer)
    this.#shown.delete(key)
  }

  /** Nobody is looking (a hidden tab): the time so far doesn't count. */
  pause(): void {
    this.#paused = true
    for (const entry of this.#shown.values()) clearTimeout(entry.timer)
  }

  /** Looking again: what is on screen starts over. */
  resume(): void {
    if (!this.#paused) return
    this.#paused = false
    for (const entry of this.#shown.values()) this.#start(entry)
  }

  clear(): void {
    for (const key of [...this.#shown.keys()]) this.hide(key)
  }
}
