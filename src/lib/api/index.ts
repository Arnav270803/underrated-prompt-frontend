/**
 * The one place the UI talks to the backend. Which backend is chosen at build time (src/lib/config.ts):
 *  - live: public data are JSON files from the CDN (/data/…), writes go to /api/* (./live)
 *  - demo: everything answered in this browser (./mock), so the site works with no backend at all
 * Only the chosen one is downloaded: the other is never part of the build.
 */
import { API_MODE } from '../config'
import type { Api } from './types'

const load: () => Promise<Api> =
  API_MODE === 'live'
    ? () => import('./live').then((module) => module.liveApi)
    : () => import('./mock/server').then((module) => module.mockApi)

let implementation: Promise<Api> | null = null

export const api = new Proxy({} as Api, {
  get: (_target, method: keyof Api) =>
    async (...args: unknown[]) => {
      implementation ??= load()
      const target = await implementation
      return (target[method] as (...a: unknown[]) => Promise<unknown>)(...args)
    },
})

export { setTokenSource } from './live/http'
export * from './types'
