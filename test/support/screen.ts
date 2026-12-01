/** The whole app (or one component), mounted in a browser of its own (dom.ts): it can be clicked, typed into and left. */
import './dom.ts'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, type ComponentType, createElement as h, type ReactElement, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter, MemoryRouter, type RouteObject, RouterProvider } from 'react-router'
import type { Data } from './app.ts'
import { openVite } from './vite.ts'

type Wrapper = ComponentType<{ children?: ReactNode }>

/** Lets everything that is under way get on: promises, timers of no length, React. */
export const settle = (ms = 0) => act(async () => void (await new Promise((resolve) => setTimeout(resolve, ms))))

/** Waits until something is so. */
export async function until(what: string, probe: () => unknown, ms = 4_000): Promise<void> {
  const end = Date.now() + ms
  while (!probe()) {
    if (Date.now() > end) throw new Error(`Waited ${ms} ms, but not: ${what}`)
    await settle(10)
  }
}

export const all = <T extends HTMLElement = HTMLElement>(selector: string, from: ParentNode = document) => [...from.querySelectorAll<T>(selector)]
export const nameOf = (element: Element) => (element.getAttribute('aria-label') ?? element.textContent ?? '').replace(/\s+/g, ' ').trim()
export const buttons = (name: string | RegExp, from: ParentNode = document) =>
  all<HTMLButtonElement>('button', from).filter((button) => (typeof name === 'string' ? nameOf(button) === name : name.test(nameOf(button))))
/** The only button called that. */
export function button(name: string | RegExp, from: ParentNode = document): HTMLButtonElement {
  const found = buttons(name, from)
  if (found.length !== 1) throw new Error(`${found.length} buttons called ${name}, of: ${all('button', from).map(nameOf).join(' | ')}`)
  return found[0]!
}
export const click = (element: Element) =>
  act(async () => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await Promise.resolve()
  })
/** Returns whether the browser's own answer to the key was prevented. */
export async function press(key: string, options: { shiftKey?: boolean } = {}): Promise<boolean> {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options })
  await act(async () => void (document.activeElement ?? document.body).dispatchEvent(event))
  return event.defaultPrevented
}

export async function openScreen() {
  const { load, close } = await openVite()
  const { AuthProvider } = await load<{ AuthProvider: Wrapper }>('/src/auth/AuthProvider.tsx')
  const { ToastProvider } = await load<{ ToastProvider: Wrapper }>('/src/components/ui/Toast.tsx')
  const { routes } = await load<{ routes: RouteObject[] }>('/src/routes.tsx')
  let leave: (() => Promise<void>) | null = null

  async function mount(content: ReactElement, data: Data) {
    await leave?.()
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Number.POSITIVE_INFINITY, retry: false } } })
    for (const [key, value] of data) client.setQueryData(key, value)
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    leave = async () => {
      await act(async () => root.unmount())
      container.remove()
      client.clear()
      leave = null
    }
    await act(async () => root.render(h(QueryClientProvider, { client }, h(AuthProvider, null, h(ToastProvider, null, content)))))
    return { client, container }
  }

  return {
    load,
    close: async () => {
      await leave?.()
      await close()
    },
    leave: async () => leave?.(),
    /** One component. */
    show: (component: ReactElement, data: Data = []) => mount(h(MemoryRouter, null, component), data),
    /** A router of the test's own. */
    showRouter: (router: ReactElement, data: Data = []) => mount(router, data),
    /** The whole app at an address: the shell, the route it leads to, and its page. */
    async open(address: string, data: Data = []) {
      const router = createMemoryRouter(routes, { initialEntries: ['/', address], initialIndex: 1 })
      while (!router.state.initialized) await new Promise((resolve) => setTimeout(resolve, 5))
      const screen = await mount(h(RouterProvider, { router }), data)
      return { ...screen, router, path: () => router.state.location.pathname }
    },
  }
}
