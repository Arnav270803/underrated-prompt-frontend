/**
 * Where the stylesheet goes in the built page: after the loading screen (index.html), at its marker, not in the head. A browser
 * paints nothing before the stylesheets above it are there, and on a slow connection that is the very time the loading screen
 * is for; it needs none of them. The app still waits for the stylesheet (`whenStyled`, src/lib/boot.ts), and it is asked for as
 * early as ever (`preload`).
 */
import type { Plugin } from 'vite'

const MARKER = '<!-- stylesheet -->'

export function stylesheetAfterBoot(html: string): string {
  const links = html.match(/<link rel="stylesheet"[^>]*>/g) ?? []
  const [link] = links
  const href = link && /href="([^"]+)"/.exec(link)?.[1]
  if (!link || !href || links.length > 1) throw new Error(`Expected one stylesheet in index.html, found ${links.length}`)
  if (html.split(MARKER).length !== 2) throw new Error(`Expected one "${MARKER}" in index.html`)
  return html
    .replace(link, () => `<link rel="preload" as="style" crossorigin href="${href}">`)
    .replace(MARKER, () => link)
}

export function bootFirst(): Plugin {
  return {
    name: 'underrated:boot-first',
    apply: 'build',
    transformIndexHtml: { order: 'post', handler: stylesheetAfterBoot },
  }
}
