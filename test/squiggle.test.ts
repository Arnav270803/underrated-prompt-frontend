/**
 * The hand-drawn orange line under "Prompts" in the home page's name (components/feed/Squiggle.tsx, `.squiggle` in
 * src/index.css). Where it is: under that word of the home page's name, nowhere else. That it is decoration: hidden from
 * screen readers, taking no room in the line, its sizes in em so that it follows the name at every size. When it draws
 * itself: after the loading screen has gone, never behind it, a moment after the name appears, once a visit. And that where
 * less motion is asked for it is simply there, drawn.
 */
import { motion } from './support/dom.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import { act, type ComponentType, createElement as h } from 'react'
import { all, openScreen, settle, until } from './support/screen.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (path: string) => readFileSync(join(root, path), 'utf8').replace(/\r\n/g, '\n')

type Boot = { endBoot: () => void; afterBoot: (run: () => void) => () => void; BOOT_FADE_MS: number; BOOT_MIN_MS: number }
type Line = { newVisit: () => void; SQUIGGLE_DELAY_MS: number }

let app: Awaited<ReturnType<typeof openScreen>>
let boot: Boot
let line: Line
let Hero: ComponentType<{ heading: boolean }>
let realNow: () => number
before(async () => {
  app = await openScreen()
  boot = await app.load<Boot>('/src/lib/boot.ts')
  line = await app.load<Line>('/src/components/feed/Squiggle.tsx')
  ;({ Hero } = await app.load<{ Hero: typeof Hero }>('/src/components/feed/Hero.tsx'))
  realNow = performance.now.bind(performance)
})
after(async () => {
  await app.close()
})
beforeEach(() => {
  line.newVisit()
  motion.reduced = false
})
afterEach(async () => {
  await app.leave()
  document.getElementById('boot')?.remove()
  motion.reduced = false
  Object.defineProperty(performance, 'now', { value: realNow, configurable: true })
})

const squiggles = () => all('.squiggle')
const state = () => squiggles()[0]?.dataset.state
/** The loading screen of index.html, as far as boot.ts knows it. */
function putBoot(): HTMLElement {
  const screen = document.createElement('div')
  screen.id = 'boot'
  screen.setAttribute('style', 'visibility: visible; opacity: 1')
  document.body.append(screen)
  return screen
}
/** The screen's time is up (it stays at least BOOT_MIN_MS): it fades, then it's gone. */
function bootTimeIsUp(): void {
  Object.defineProperty(performance, 'now', { value: () => boot.BOOT_MIN_MS, configurable: true })
  boot.endBoot()
}
const bootGone = () => until('the loading screen is gone', () => !document.getElementById('boot'), boot.BOOT_FADE_MS + 500)
/** The drawing has played to its end. */
async function animationEnds(): Promise<void> {
  await act(async () => {
    document.querySelector('.squiggle path')!.dispatchEvent(new Event('animationend', { bubbles: true }))
    await Promise.resolve()
  })
}

/* ---------------------------------------------------------------- where it is */

describe('the line under "Prompts"', () => {
  it('is in the home page’s name, under "Prompts", and the only one', async () => {
    await app.open('/')
    const name = all('main h1')
    assert.equal(name.length, 1)
    assert.equal(name[0]!.textContent, 'Underrated Prompts')
    assert.equal(squiggles().length, 1)
    const word = squiggles()[0]!.parentElement!
    assert.equal(word.parentElement, name[0])
    assert.equal(word.textContent, 'Prompts')
    assert.match(word.className, /\bitalic text-accent\b/)
    // It hangs from the start of the word, which never breaks from it. Not under "Underrated".
    assert.equal(word.firstChild, squiggles()[0])
    assert.match(word.className, /\bwhitespace-nowrap\b/)
    const nodes = [...name[0]!.childNodes]
    assert.equal(nodes.slice(0, nodes.indexOf(word)).map((node) => node.textContent).join(''), 'Underrated ')
    assert.equal(nodes.at(-1), word)
    // Not beside the mark either: the name in the sidebar is as it was.
    assert.equal(all('aside .squiggle, nav .squiggle').length, 0)
  })

  it('is decoration: hidden from screen readers, nothing to read, nothing to focus', async () => {
    await app.open('/')
    const svg = document.querySelector('.squiggle svg')!
    assert.equal(svg.getAttribute('aria-hidden'), 'true')
    assert.equal(svg.getAttribute('focusable'), 'false')
    assert.equal(svg.querySelectorAll('title, desc, text, a').length, 0)
    assert.equal(squiggles()[0]!.textContent, '')
    assert.equal(squiggles()[0]!.getAttribute('tabindex'), null)
    // One stroke, whose length counts as 1: a dash of 1 is the whole line.
    const paths = all('path', squiggles()[0])
    assert.equal(paths.length, 1)
    assert.equal(paths[0]!.getAttribute('pathLength'), '1')
  })

  it('stays with the name when a filter is on (it is no longer the heading), and is on no other page', async () => {
    await app.open('/?type=image')
    assert.equal(all('main h1 .squiggle').length, 0)
    assert.equal(squiggles().length, 1)
    assert.equal(squiggles()[0]!.parentElement!.textContent, 'Prompts')
    // (Gone before the next page is read: its line would start drawing in between.)
    await app.leave()
    // Search results come first, without the name; and the other pages have no such name.
    for (const address of ['/?q=holiday', '/skills', '/trending', '/saved']) {
      await app.open(address)
      assert.equal(squiggles().length, 0, address)
      await app.leave()
    }
  })
})

/* ---------------------------------------------------------------- how it looks: the CSS */

describe('its CSS', () => {
  const css = read('src/index.css')
  const section = css.slice(css.indexOf('@layer components {\n  .squiggle {'), css.indexOf('@keyframes squiggle-draw'))
  const reduced = section.slice(section.indexOf('@media (prefers-reduced-motion: reduce)'))
  /** A rule's declarations, by its exact selector. */
  function rule(selector: string, from = section): Record<string, string> {
    const at = from.indexOf(`${selector} {`)
    assert.ok(at >= 0, `no rule for ${selector}`)
    const body = from.slice(at + selector.length + 2, from.indexOf('}', at))
    return Object.fromEntries([...body.matchAll(/([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name!, value!.trim()]))
  }
  const em = (value: string | undefined) => {
    assert.match(value ?? '', /^-?[\d.]+em$/)
    return Number.parseFloat(value!)
  }

  it('takes no room: a mark on the baseline with no size, the line hanging from it, nothing to point at', () => {
    assert.ok(section.length > 0)
    const mark = rule('.squiggle')
    assert.deepEqual(
      ['position', 'display', 'width', 'height', 'vertical-align', 'pointer-events'].map((name) => mark[name]),
      ['relative', 'inline-block', '0', '0', 'baseline', 'none'],
    )
    assert.equal(rule('.squiggle svg').position, 'absolute')
    assert.equal(rule('.squiggle svg').overflow, 'visible')
  })

  it('follows the name at every size: no px, only em; about as wide as the word, and not stretched', () => {
    const svg = rule('.squiggle svg')
    const [top, left, width, height] = ['top', 'left', 'width', 'height'].map((side) => em(svg[side]))
    assert.doesNotMatch(section + css.slice(css.indexOf('@keyframes squiggle-draw')).split('\n}\n')[0], /\dpx\b/)
    // "Prompts" in its italic is 2.86 em wide (the tracking included), its ink 2.94 em, from the foot of the "P".
    assert.ok(width! >= 2.8 && width! <= 3.1, `${width}`)
    assert.ok(left! <= 0 && left! >= -0.1, `${left}`)
    // Its picture keeps its proportions: as wide for its height as its viewBox.
    const viewBox = /<svg viewBox="0 0 (\d+) (\d+)"/.exec(read('src/components/feed/Squiggle.tsx'))!
    assert.ok(Math.abs(width! / height! - Number(viewBox[1]) / Number(viewBox[2])) < 0.01)
    // Under the word, and clear of the tail of its "p" (0.21 em under the baseline). A hundred units of the line are one em.
    const units = Number(viewBox[1]) / width!
    const ys = [...read('src/components/feed/Squiggle.tsx').matchAll(/const LINE = '([^']+)'/g)][0]![1]!
      .match(/-?[\d.]+/g)!
      .map(Number)
      .filter((_, i) => i % 2 === 1)
    const stroke = Number(rule('.squiggle path')['stroke-width'])
    const highest = top! + (Math.min(...ys) - stroke / 2) / units
    const lowest = top! + (Math.max(...ys) + stroke / 2) / units
    assert.ok(highest >= 0.23, `its top is ${highest.toFixed(3)} em under the baseline`)
    // And above the line under the name, which starts 0.43 em under the baseline at the largest size.
    assert.ok(lowest <= 0.36, `its bottom is ${lowest.toFixed(3)} em under the baseline`)
  })

  it('is one rounded stroke of the brand orange, which no theme changes', () => {
    const path = rule('.squiggle path')
    assert.equal(path.stroke, 'var(--color-accent)')
    assert.equal(path.fill, 'none')
    assert.equal(path['stroke-linecap'], 'round')
    assert.match(css, /--color-accent: #f97424;/)
  })

  it('draws itself from the left in about a second, easing out, and hides until then', () => {
    const drawing = rule('.squiggle[data-state="drawing"] path')
    const [, name, seconds, easing, fill] = /^([\w-]+) ([\d.]+)s (\S+) (\w+)$/.exec(drawing.animation ?? '') ?? []
    assert.equal(name, 'squiggle-draw')
    assert.ok(Number(seconds) >= 0.9 && Number(seconds) <= 1.2, `${seconds} s`)
    assert.equal(easing, 'ease-out')
    assert.equal(fill, 'both')
    // A dash as long as the line, then as long a gap: moved from 1 to 0 it is drawn from its start, the left.
    assert.equal(drawing['stroke-dasharray'], '1 1')
    assert.match(css, /@keyframes squiggle-draw \{\s*from \{\s*stroke-dashoffset: 1;\s*\}\s*to \{\s*stroke-dashoffset: 0;\s*\}\s*\}/)
    assert.match(read('src/components/feed/Squiggle.tsx'), /const LINE = 'M4 [\d.]+C/)
    assert.equal(rule('.squiggle[data-state="waiting"] path').visibility, 'hidden')
  })

  it('where less motion is asked for, is simply there: drawn whole, nothing moves', () => {
    assert.deepEqual(rule('.squiggle[data-state] path', reduced), { visibility: 'visible', 'stroke-dasharray': 'none', animation: 'none' })
  })
})

/* ---------------------------------------------------------------- when it draws */

describe('when it draws', () => {
  it('not behind the loading screen: once it has gone, faded and all, a moment later', async () => {
    putBoot()
    await app.show(h(Hero, { heading: true }))
    assert.equal(state(), 'waiting')
    await settle(line.SQUIGGLE_DELAY_MS + 150)
    assert.equal(state(), 'waiting', 'it drew behind the loading screen')
    bootTimeIsUp()
    assert.equal(document.getElementById('boot')?.dataset.leaving, 'true')
    assert.equal(state(), 'waiting', 'it drew while the loading screen faded')
    await bootGone()
    const gone = Date.now()
    assert.equal(state(), 'waiting')
    await until('it draws', () => state() === 'drawing', line.SQUIGGLE_DELAY_MS + 500)
    const after = Date.now() - gone
    assert.ok(after >= line.SQUIGGLE_DELAY_MS - 30 && after <= line.SQUIGGLE_DELAY_MS + 400, `${after} ms`)
    // Once drawn, it stays: whole, without its dashes.
    await animationEnds()
    assert.equal(state(), 'drawn')
  })

  it('without a loading screen (the home page opened from another page), a moment after the name appears', async () => {
    const start = Date.now()
    await app.show(h(Hero, { heading: true }))
    assert.equal(state(), 'waiting')
    await until('it draws', () => state() === 'drawing', line.SQUIGGLE_DELAY_MS + 500)
    const took = Date.now() - start
    assert.ok(took >= line.SQUIGGLE_DELAY_MS - 30 && took <= line.SQUIGGLE_DELAY_MS + 400, `${took} ms`)
    assert.ok(line.SQUIGGLE_DELAY_MS > 0 && line.SQUIGGLE_DELAY_MS <= 400)
  })

  it('once a visit: made again (a filter, back on the home page), it is simply there', async () => {
    await app.show(h(Hero, { heading: true }))
    await until('it draws', () => state() === 'drawing', line.SQUIGGLE_DELAY_MS + 500)
    // Mid-drawing, the name stops being the heading: a new element, drawn at once.
    await app.show(h(Hero, { heading: false }))
    assert.equal(state(), 'drawn')
    await settle(line.SQUIGGLE_DELAY_MS + 100)
    assert.equal(state(), 'drawn')
    await app.show(h(Hero, { heading: true }))
    assert.equal(state(), 'drawn')
  })

  it('where less motion is asked for, it is there at once, drawn, even with the loading screen up', async () => {
    motion.reduced = true
    putBoot()
    await app.show(h(Hero, { heading: true }))
    assert.equal(state(), 'drawn')
    await settle(line.SQUIGGLE_DELAY_MS + 100)
    assert.equal(state(), 'drawn')
  })

  it('called off when the name goes before the loading screen does: it has not drawn, so the next one will', async () => {
    putBoot()
    await app.show(h(Hero, { heading: true }))
    await app.leave()
    bootTimeIsUp()
    await bootGone()
    await settle(line.SQUIGGLE_DELAY_MS + 100)
    await app.show(h(Hero, { heading: true }))
    assert.equal(state(), 'waiting')
    await until('it draws', () => state() === 'drawing', line.SQUIGGLE_DELAY_MS + 500)
  })
})

describe('afterBoot', () => {
  it('runs at once where there is no loading screen', () => {
    let runs = 0
    boot.afterBoot(() => runs++)
    assert.equal(runs, 1)
  })

  it('otherwise once the screen is gone, faded and all; once; and not if it was called off', async () => {
    putBoot()
    const runs: string[] = []
    boot.afterBoot(() => runs.push('one'))
    const off = boot.afterBoot(() => runs.push('called off'))
    boot.afterBoot(() => runs.push('two'))
    off()
    bootTimeIsUp()
    await settle(boot.BOOT_FADE_MS / 2)
    assert.deepEqual([...runs], [])
    await bootGone()
    assert.deepEqual([...runs], ['one', 'two'])
    // Where less motion is asked for, the screen goes at once, and so do they.
    motion.reduced = true
    putBoot()
    boot.afterBoot(() => runs.push('three'))
    boot.endBoot()
    assert.deepEqual([...runs], ['one', 'two', 'three'])
  })
})
