/**
 * A browser for the app's own components (happy-dom): what is rendered can be clicked, typed into and left. Import it before
 * anything that renders. One per test file: each runs in a process of its own.
 */
import { Window } from 'happy-dom'

const browser = new Window({ url: 'https://example.com/', width: 1280, height: 900 })

/** Everything the components (and React) ask the window for. */
const GLOBALS = [
  ...['window', 'document', 'navigator', 'location', 'history', 'localStorage', 'sessionStorage', 'CSS'],
  ...['Node', 'Element', 'HTMLElement', 'SVGElement', 'DocumentFragment', 'Text', 'HTMLDialogElement', 'HTMLInputElement', 'HTMLIFrameElement', 'HTMLImageElement'],
  ...['Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'FocusEvent', 'InputEvent', 'StorageEvent'],
  ...['MutationObserver', 'ResizeObserver', 'IntersectionObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'matchMedia'],
]
const windowOf = browser as unknown as Record<string, unknown>
for (const name of GLOBALS) {
  const value = name === 'window' ? browser : windowOf[name]
  const bound = typeof value === 'function' && /^[a-z]/.test(name) ? value.bind(browser) : value
  Object.defineProperty(globalThis, name, { value: bound, configurable: true, writable: true })
}
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
// Timers are Node's own (so that they can be mocked), and the app's long ones (reading lists again after a while) don't keep
// the test process waiting.
const nodeSetTimeout = globalThis.setTimeout
globalThis.setTimeout = ((handler: () => void, ms?: number, ...args: unknown[]) => {
  const timer = nodeSetTimeout(handler, ms, ...(args as []))
  if ((ms ?? 0) >= 5_000) timer.unref()
  return timer
}) as typeof setTimeout
for (const name of ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] as const) {
  Object.defineProperty(browser, name, {
    get: () => globalThis[name],
    configurable: true,
  })
}
// Pages scroll to the top, or back to where they were: there is nothing to scroll here.
Object.assign(browser, { scrollTo: () => undefined, scrollBy: () => undefined })

/** Whether people ask for less motion, and what is listening for a change of that. */
export const motion = { reduced: false }
Object.defineProperty(browser, 'matchMedia', {
  value: (query: string) => ({
    media: query,
    get matches() {
      return /prefers-reduced-motion:\s*reduce/.test(query) && motion.reduced
    },
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  }),
  configurable: true,
})
Object.defineProperty(globalThis, 'matchMedia', { value: (browser as unknown as { matchMedia: unknown }).matchMedia, configurable: true })

export { browser }
