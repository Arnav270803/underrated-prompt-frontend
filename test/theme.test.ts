/**
 * The Ember theme, checked from its source: src/index.css.
 *   - every text colour passes WCAG AA for small text (4.5:1) on every surface it is used on
 *   - the ramp is warm, the brand values are untouched, and no cool grey is left in a component
 *   - the ember glow appears only on the active nav item and the "Share a prompt" button
 */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import { MARK } from '../src/components/brand/mark.ts'
import { blend, contrast, parseHex } from './support/contrast.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (path: string) => readFileSync(join(root, path), 'utf8')
const css = read('src/index.css')

const tokens = Object.fromEntries([...css.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1]!, m[2]!.toLowerCase()]))
const color = (name: string) => {
  const value = tokens[name]
  assert.ok(value, `--color-${name} is not defined in src/index.css`)
  return parseHex(value)
}

const SURFACES = ['ink', 'ink-2', 'card', 'card-2', 'inset', 'raised', 'field', 'field-2', 'pill', 'pill-2']
/** Where the quietest text may be used: everywhere but pills. */
const QUIET_SURFACES = SURFACES.filter((name) => !name.startsWith('pill'))

describe('contrast (WCAG AA, small text: 4.5:1)', () => {
  const pairs: Array<[text: string, surfaces: string[]]> = [
    ['fg', SURFACES],
    ['fg-2', SURFACES],
    ['muted', SURFACES],
    ['faint', QUIET_SURFACES],
    ['accent', SURFACES],
    ['success', SURFACES],
    ['danger', SURFACES],
    ['warning', SURFACES],
    ['live', SURFACES],
    ['danger-2', [...SURFACES, 'danger-surface', 'danger-surface-2']],
    // Text on the orange buttons, and on the one that deletes for good.
    ['accent-ink', ['accent', 'accent-2']],
    ['destroy-ink', ['destroy', 'destroy-2']],
    // The selected filter chip: dark text on the light fill; the before/after handle.
    ['ink', ['fg', 'fg-2']],
  ]
  for (const [text, surfaces] of pairs) {
    it(`${text} on ${surfaces.join(', ')}`, () => {
      for (const surface of surfaces) {
        const ratio = contrast(color(text), color(surface))
        assert.ok(ratio >= 4.5, `${text} on ${surface} is ${ratio.toFixed(2)}:1`)
      }
    })
  }

  /** Text on a tint of its own colour (badges, notices, the active nav item), over the surfaces they sit on. */
  const tints: Array<[text: string, tint: string, alpha: number]> = [
    ['accent', 'accent', 0.15],
    ['accent', 'accent', 0.1],
    ['fg', 'accent', 0.1],
    ['fg', 'accent', 0.09],
    ['muted', 'accent', 0.1],
    ['success', 'success', 0.15],
    ['danger', 'danger', 0.15],
    ['danger-2', 'danger', 0.1],
    ['warning', 'warning', 0.15],
  ]
  for (const [text, tint, alpha] of tints) {
    it(`${text} on ${tint} at ${alpha * 100}%`, () => {
      for (const surface of ['ink', 'ink-2', 'card', 'card-2', 'raised']) {
        const ratio = contrast(color(text), blend(color(tint), alpha, color(surface)))
        assert.ok(ratio >= 4.5, `${text} on ${tint}/${alpha} over ${surface} is ${ratio.toFixed(2)}:1`)
      }
    })
  }

  it('the focus ring and the selected borders stand out from every surface (3:1)', () => {
    for (const surface of SURFACES) assert.ok(contrast(color('accent'), color(surface)) >= 3)
  })

  it('body text stays readable on hovered surfaces (a little white added)', () => {
    for (const text of ['fg', 'fg-2', 'muted']) {
      for (const surface of ['ink', 'card', 'raised']) {
        const ratio = contrast(color(text), blend(parseHex('#ffffff'), 0.05, color(surface)))
        assert.ok(ratio >= 4.5, `${text} on hovered ${surface} is ${ratio.toFixed(2)}:1`)
      }
    }
  })
})

describe('the ramp', () => {
  it('every surface, line and text colour is warm: red ≥ green ≥ blue, red above blue', () => {
    for (const name of [...SURFACES, 'line', 'line-2', 'line-3', 'fg', 'fg-2', 'muted', 'faint']) {
      const [r, g, b] = color(name)
      assert.ok(r >= g && g >= b && r > b, `--color-${name} is ${tokens[name]}`)
    }
  })

  it('surfaces get lighter as they come forward', () => {
    const lightness = (name: string) => color(name).reduce((sum, channel) => sum + channel, 0)
    const steps = ['ink', 'card', 'raised', 'pill', 'pill-2']
    for (let i = 1; i < steps.length; i++) assert.ok(lightness(steps[i]!) > lightness(steps[i - 1]!), steps[i])
  })

  it('the brand is untouched: the mark, the accent and its ink', () => {
    assert.equal(MARK.tile, '#F97424')
    assert.equal(MARK.ink, '#1C0E04')
    assert.equal(tokens.accent, '#f97424')
    assert.equal(tokens['accent-ink'], '#1c0e04')
  })

  it('the image people share uses the theme', () => {
    const card = read('src/lib/taste-card.ts')
    for (const name of ['card', 'fg']) assert.ok(card.includes(`${name}: '${tokens[name]}'`), name)
    assert.ok(card.includes('accent: MARK.tile'))
  })

  it('the browser chrome matches the page', () => {
    const page = tokens.ink!
    assert.match(read('index.html'), new RegExp(`name="theme-color" content="${page}"`, 'i'))
    assert.match(read('index.html'), new RegExp(`html \\{ background: ${page};`, 'i'))
    const manifest = JSON.parse(read('public/site.webmanifest'))
    assert.equal(manifest.background_color.toLowerCase(), page)
    assert.equal(manifest.theme_color.toLowerCase(), page)
  })
})

/* ---------------------------------------------------------------- the components */

function sources(dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`
    if (entry.isDirectory()) return sources(path)
    return /\.(tsx?|css)$/.test(entry.name) ? [path] : []
  })
}
const components = sources('src').filter((path) => path !== 'src/index.css' && !path.startsWith('src/lib/api/mock/'))
const posix = (path: string) => relative(root, join(root, path)).split(sep).join('/')

/** Files that may name a colour themselves: the brand mark, Google's button, the like heart, code colours, artwork. */
const OWN_COLORS = new Set([
  'src/components/brand/mark.ts',
  'src/components/auth/SignInPanel.tsx',
  'src/components/prompt/actions.tsx',
  'src/lib/highlight.ts',
  'src/lib/taste-art.ts',
  'src/lib/taste-card.ts',
  'src/lib/avatar-mark.ts',
])

describe('components', () => {
  it('use tokens, never a hard-coded colour', () => {
    const found = components
      .filter((path) => !OWN_COLORS.has(posix(path)))
      .flatMap((path) => [...read(path).matchAll(/(?<![&\w])#[0-9a-fA-F]{6}\b/g)].map((m) => `${posix(path)}: ${m[0]}`))
    assert.deepEqual(found, [])
  })

  it('give the ember glow to the active nav item and the Share button only', () => {
    const glowing = components.filter((path) => /\b(?:drop-)?shadow-ember\b|shadow-\[[^\]]*249[_ ]116[_ ]36/.test(read(path))).map(posix)
    assert.deepEqual(glowing.sort(), ['src/components/layout/MobileTabBar.tsx', 'src/components/layout/Sidebar.tsx'])
    // The "Share a prompt" button, and the Share tab on phones: one each.
    for (const path of glowing) assert.equal(read(path).split('shadow-ember-cta').length - 1, 1, path)
  })
})
