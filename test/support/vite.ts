/** The app's own modules, TSX and all, compiled by Vite as the site's build compiles them. No browser, no network. */
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

/** What this "browser" has in its localStorage. */
export const stored = new Map<string, string>()

const localStorage = {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => void stored.set(key, value),
  removeItem: (key: string) => void stored.delete(key),
}
const nothing = () => undefined

// As much of a browser as the modules ask for while they are loaded and rendered. (With dom.ts there is a whole one.)
if ('document' in globalThis) {
  for (const place of [globalThis, globalThis.window]) Object.defineProperty(place, 'localStorage', { value: localStorage, configurable: true })
} else {
  Object.assign(globalThis, {
    window: {
      localStorage,
      addEventListener: nothing,
      removeEventListener: nothing,
      matchMedia: () => ({ matches: false, addEventListener: nothing, removeEventListener: nothing }),
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
      location: { origin: 'https://example.com', pathname: '/', search: '' },
      history: { length: 1 },
    },
    localStorage,
  })
}

export async function openVite() {
  const vite = await createServer({
    root: fileURLToPath(new URL('../..', import.meta.url)),
    // (Not "live": no .env file of this machine decides what is tested.)
    mode: 'test',
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  return {
    load: <T>(path: string) => vite.ssrLoadModule(path) as Promise<T>,
    close: () => vite.close(),
  }
}
