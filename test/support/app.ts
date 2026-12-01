/**
 * The app's real components, rendered to HTML. Nothing is fetched (what a page reads is put into the query cache first)
 * and no effect runs.
 */
import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query'
import { type ComponentType, createElement as h, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createMemoryRouter, matchRoutes, MemoryRouter, type RouteObject, RouterProvider } from 'react-router'
import { openVite, stored } from './vite.ts'

/** What has been read already, by its query key. */
export type Data = Array<[QueryKey, unknown]>

type Wrapper = ComponentType<{ children?: ReactNode }>

export async function openApp() {
  const { load, close } = await openVite()
  const { AuthProvider } = await load<{ AuthProvider: Wrapper }>('/src/auth/AuthProvider.tsx')
  const { ToastProvider } = await load<{ ToastProvider: Wrapper }>('/src/components/ui/Toast.tsx')
  const { routes } = await load<{ routes: RouteObject[] }>('/src/routes.tsx')

  function around(content: ReactElement, data: Data): string {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Number.POSITIVE_INFINITY, retry: false } } })
    for (const [key, value] of data) client.setQueryData(key, value)
    try {
      return renderToStaticMarkup(h(QueryClientProvider, { client }, h(AuthProvider, null, h(ToastProvider, null, content))))
    } finally {
      client.clear()
    }
  }

  return {
    load,
    close,
    /** The route an address leads to. */
    routeOf: (address: string) => matchRoutes(routes, address)?.at(-1)?.route,
    /** One component, on a page at some address. */
    render: (component: ReactElement, data: Data = []) => around(h(MemoryRouter, null, component), data),
    /** The whole app at an address: the shell, the route it leads to, and its page. */
    async open(address: string, data: Data = []): Promise<string> {
      const router = createMemoryRouter(routes, { initialEntries: [address] })
      // (The page's own code is loaded first.)
      while (!router.state.initialized) await new Promise((resolve) => setTimeout(resolve, 5))
      try {
        return around(h(RouterProvider, { router }), data)
      } finally {
        router.dispose()
      }
    },
  }
}

const DEMO_SESSION = 'up:demo-session'

/** Signed in (or out: null) while `run` runs. What the server says about them belongs in the data: `me`. */
export async function signedInAs<T>(who: 'admin' | 'creator' | null, run: (me: Data) => T | Promise<T>): Promise<T> {
  if (!who) return run([])
  const isAdmin = who === 'admin'
  // (The session says "admin" for both: only what the server says counts.)
  stored.set(DEMO_SESSION, JSON.stringify({ userId: 'u1', email: 'someone@example.com', name: 'Someone', isAdmin: true }))
  try {
    return await run([[['me', 'u1'], { profile: null, isAdmin }]])
  } finally {
    stored.delete(DEMO_SESSION)
  }
}

/* ---------------------------------------------------------------- reading what came out */

const unescaped = (text: string) =>
  text.replace(/&#x27;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')

/** What there is to read, in order, with single spaces. (Not the window's title.) */
export function textOf(html: string): string {
  const text = html
    .replace(/<(script|style|title)\b.*?<\/\1>/gs, ' ')
    // (Where a word may break is not where it ends.)
    .replace(/<wbr\b[^>]*>/g, '')
    .replace(/<[^>]+>/g, ' ')
  return unescaped(text)
    .replace(/\s+/g, ' ')
    .replace(/ ([,.:”])/g, '$1')
    .replace(/“ /g, '“')
    .trim()
}

/** The main part of a page, without the shell around it. */
export const mainOf = (html: string) => /<main\b.*?<\/main>/s.exec(html)?.[0] ?? ''

const attribute = (attributes: string, name: string) => unescaped(new RegExp(`\\b${name}="([^"]*)"`).exec(attributes)?.[1] ?? '')

/** Every link: where it leads, and what it says. */
export const linksIn = (html: string) =>
  [...html.matchAll(/<a\b([^>]*)>(.*?)<\/a>/gs)].map(([, attributes = '', inside = '']) => ({
    href: attribute(attributes, 'href'),
    text: textOf(inside),
    target: attribute(attributes, 'target'),
    rel: attribute(attributes, 'rel'),
  }))

/** Every button: what it says (or is called), and whether it's pressed or selected. */
export const buttonsIn = (html: string) =>
  [...html.matchAll(/<button\b([^>]*)>(.*?)<\/button>/gs)].map(([, attributes = '', inside = '']) => ({
    text: textOf(inside) || attribute(attributes, 'aria-label'),
    on: attribute(attributes, 'aria-pressed') || attribute(attributes, 'aria-selected'),
  }))

/** Every card: its title, and its own HTML. */
export const cardsIn = (html: string) =>
  [...html.matchAll(/<article\b.*?<\/article>/gs)].map(([card]) => ({ title: textOf(/<h3\b.*?<\/h3>/s.exec(card)?.[0] ?? ''), html: card }))
