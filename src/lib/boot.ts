/**
 * The loading screen in index.html. It is there before any code is, shows itself on every visit (CSS alone), and lets
 * every click through. The app takes it away once its shell is there and the animation has played, or at once where
 * less motion is asked for. A cap takes it away if something is stuck.
 */

export const BOOT_FADE_MS = 180
/**
 * How long the screen stays at least, so the word-wipe can play. The CSS animation itself is 9 s, with
 * cubic-bezier(0.06, 0.72, 0.12, 1): most of the motion is done by about this time.
 */
export const BOOT_MIN_MS = 3_600
/** It never stays longer than this once the app runs, whatever the app is waiting for. */
export const BOOT_CAP_MS = 20_000

const element = () => document.getElementById('boot')

let hideTimer: ReturnType<typeof setTimeout> | undefined

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function clearHideTimer(): void {
  if (hideTimer === undefined) return
  window.clearTimeout(hideTimer)
  hideTimer = undefined
}

/** What is waiting for the screen to be gone (`afterBoot`). */
const waiting = new Set<() => void>()

function remove(boot: HTMLElement): void {
  boot.remove()
  for (const run of [...waiting]) {
    waiting.delete(run)
    run()
  }
}

function dismiss(boot: HTMLElement, instant: boolean): void {
  clearHideTimer()
  if (instant) {
    remove(boot)
    return
  }
  boot.dataset.leaving = 'true'
  // From wherever its own fade has got to.
  const { opacity } = getComputedStyle(boot)
  Object.assign(boot.style, { animation: 'none', visibility: 'visible', opacity })
  void boot.offsetWidth
  Object.assign(boot.style, { transition: `opacity ${BOOT_FADE_MS}ms ease-out`, opacity: '0' })
  window.setTimeout(() => remove(boot), BOOT_FADE_MS + 20)
}

/**
 * Runs `run` once the screen is gone, faded out and all (at once if there is none): what plays when the page appears
 * shouldn't play behind it. Returns what calls it off.
 */
export function afterBoot(run: () => void): () => void {
  if (!element()) {
    run()
    return () => undefined
  }
  waiting.add(run)
  return () => void waiting.delete(run)
}

/**
 * Takes it away once the animation has had its time (or at once if less motion is asked for). Safe to call again.
 * Call this when the app's shell is there; if the animation is still playing, the screen stays until it has finished.
 */
export function endBoot(): void {
  settleBoot(false)
}

function settleBoot(force: boolean): void {
  const boot = element()
  if (!boot || boot.dataset.leaving) return
  if (reducedMotion()) {
    dismiss(boot, true)
    return
  }
  if (!force) {
    const wait = BOOT_MIN_MS - performance.now()
    if (wait > 0) {
      if (hideTimer !== undefined) return
      hideTimer = window.setTimeout(() => {
        hideTimer = undefined
        settleBoot(false)
      }, wait)
      return
    }
  }
  dismiss(boot, false)
}

/** Called when the app starts: however long the first page takes, the screen doesn't outlast the cap. */
export function capBoot(): void {
  if (element()) window.setTimeout(() => settleBoot(true), BOOT_CAP_MS)
}

/**
 * Runs it once the app's stylesheet is there, or can't be had. It comes after the loading screen (vite.boot.ts): most browsers
 * run none of the app's code before it, but Safari does, and would show the app without any styles for that long.
 */
export function whenStyled(run: () => void): void {
  const link = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"]')
  let waiting = Boolean(link && !link.sheet && document.readyState !== 'complete')
  if (!link || !waiting) {
    run()
    return
  }
  const go = () => {
    if (!waiting) return
    waiting = false
    run()
  }
  link.addEventListener('load', go)
  link.addEventListener('error', go)
  // (It may have failed before anybody listened.)
  window.addEventListener('load', go)
}
