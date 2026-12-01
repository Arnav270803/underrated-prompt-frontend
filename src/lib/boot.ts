/**
 * The loading screen in index.html. It is there before any code is, shows itself only if the app takes a while (CSS alone,
 * so a fast load never sees it), and lets every click through. The app takes it away as soon as there is something to see.
 */

export const BOOT_FADE_MS = 180
/** It never stays longer than this once the app runs, whatever the app is waiting for. */
export const BOOT_CAP_MS = 6_000
/** Fainter than this, it has hardly begun to show: nobody has seen it, and nobody should. */
const FAINT = 0.08

const element = () => document.getElementById('boot')

/** Takes it away: at once if it hasn't shown (or less motion is asked for), otherwise it fades. Safe to call again. */
export function endBoot(): void {
  const boot = element()
  if (!boot || boot.dataset.leaving) return
  const { visibility, opacity } = getComputedStyle(boot)
  const seen = visibility !== 'hidden' && Number(opacity) > FAINT
  if (!seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    boot.remove()
    return
  }
  boot.dataset.leaving = 'true'
  // From wherever its own fade has got to.
  Object.assign(boot.style, { animation: 'none', visibility: 'visible', opacity })
  void boot.offsetWidth
  Object.assign(boot.style, { transition: `opacity ${BOOT_FADE_MS}ms ease-out`, opacity: '0' })
  window.setTimeout(() => boot.remove(), BOOT_FADE_MS + 20)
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

/** Called when the app starts: however long the first page takes, the screen doesn't outlast the cap. */
export function capBoot(): void {
  if (element()) window.setTimeout(endBoot, BOOT_CAP_MS)
}
