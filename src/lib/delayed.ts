/**
 * When to say that something is taking a moment. Pure but for the clock it is given: tested by test/loading.test.ts.
 *
 * What is done quickly is never mentioned: only after `delay` without a break is anything shown. What was shown stays for at
 * least `min`, so that it doesn't flash, and then finishes (`finishing`: the bar runs to its end and fades).
 */
export type Phase = 'idle' | 'waiting' | 'shown' | 'finishing'

export interface DelayedOptions {
  /** Busy this long before anything is shown. */
  delay: number
  /** Shown for at least this long. */
  min: number
  /** How long it takes to finish. */
  finish: number
}

export interface Clock {
  now: () => number
  setTimeout: (run: () => void, ms: number) => unknown
  clearTimeout: (timer: never) => void
}

const REAL: Clock = {
  now: () => Date.now(),
  setTimeout: (run, ms) => setTimeout(run, ms),
  clearTimeout: (timer) => clearTimeout(timer),
}

export interface Delayed {
  phase: () => Phase
  setBusy: (busy: boolean) => void
  /** Nothing happens after this. */
  stop: () => void
}

export function createDelayed({ delay, min, finish }: DelayedOptions, onPhase: (phase: Phase) => void, clock: Clock = REAL): Delayed {
  let phase: Phase = 'idle'
  let busy = false
  let shownAt = 0
  let timer: unknown

  const go = (next: Phase) => {
    phase = next
    onPhase(next)
  }
  const after = (ms: number, run: () => void) => {
    clock.clearTimeout(timer as never)
    timer = clock.setTimeout(run, ms)
  }
  const show = () => {
    shownAt = clock.now()
    go('shown')
  }
  const end = () => {
    go('finishing')
    after(finish, () => go('idle'))
  }

  return {
    phase: () => phase,
    setBusy(next) {
      if (next === busy) return
      busy = next
      if (busy) {
        if (phase === 'shown') clock.clearTimeout(timer as never)
        // Something else began while the last was finishing: straight on, there is something on the screen already.
        else if (phase === 'finishing') {
          clock.clearTimeout(timer as never)
          show()
        } else {
          go('waiting')
          after(delay, show)
        }
        return
      }
      if (phase === 'waiting') {
        clock.clearTimeout(timer as never)
        go('idle')
      } else if (phase === 'shown') {
        const left = shownAt + min - clock.now()
        if (left > 0) after(left, end)
        else end()
      }
    },
    stop() {
      clock.clearTimeout(timer as never)
      onPhase = () => undefined
    },
  }
}
