/**
 * Loading: the screen before the app is there, the line across the top, and skeletons. The screen plays on every visit.
 * Quick page changes show none of the top line, and where less motion is asked for nothing moves.
 */
import { motion } from './support/dom.ts'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import { act, type ComponentType, createElement as h, type ReactElement } from 'react'
import { createMemoryRouter, type RouteObject, RouterProvider } from 'react-router'
import { createDelayed, type Phase } from '../src/lib/delayed.ts'
import { stylesheetAfterBoot } from '../vite.boot.ts'
import { prompt } from './support/prompts.ts'
import { all, openScreen, settle, until } from './support/screen.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (path: string) => readFileSync(join(root, path), 'utf8')

/* ---------------------------------------------------------------- when to say anything */

describe('something that takes a moment', () => {
  const OPTIONS = { delay: 200, min: 300, finish: 400 }

  /** A clock that only moves when it is told to. */
  function setUp() {
    let now = 0
    let next = 1
    const timers = new Map<number, { at: number; run: () => void }>()
    const phases: Array<[at: number, phase: Phase]> = []
    const delayed = createDelayed(OPTIONS, (phase) => phases.push([now, phase]), {
      now: () => now,
      setTimeout: (run, ms) => {
        timers.set(next, { at: now + ms, run })
        return next++
      },
      clearTimeout: (timer) => void timers.delete(timer as unknown as number),
    })
    return {
      delayed,
      phases,
      pending: () => timers.size,
      /** Moves the clock on, running what is due on the way, in its order. */
      wait(ms: number) {
        const end = now + ms
        for (;;) {
          const due = [...timers].filter(([, timer]) => timer.at <= end).sort(([, a], [, b]) => a.at - b.at)[0]
          if (!due) break
          timers.delete(due[0])
          now = due[1].at
          due[1].run()
        }
        now = end
      },
    }
  }

  it('that is done quickly shows nothing, ever', () => {
    const t = setUp()
    t.delayed.setBusy(true)
    t.wait(199)
    t.delayed.setBusy(false)
    t.wait(5_000)
    assert.deepEqual(t.phases.map(([, phase]) => phase), ['waiting', 'idle'])
    assert.equal(t.pending(), 0)
  })

  it('many quick ones, one after the other, add up to nothing', () => {
    const t = setUp()
    for (let i = 0; i < 20; i++) {
      t.delayed.setBusy(true)
      t.wait(150)
      t.delayed.setBusy(false)
      t.wait(5)
    }
    assert.ok(!t.phases.some(([, phase]) => phase === 'shown'))
  })

  it('that takes longer is shown after the delay, until it is done, and finishes', () => {
    const t = setUp()
    t.delayed.setBusy(true)
    t.wait(1_000)
    t.delayed.setBusy(false)
    t.wait(1_000)
    assert.deepEqual(t.phases, [
      [0, 'waiting'],
      [200, 'shown'],
      [1_000, 'finishing'],
      [1_400, 'idle'],
    ])
  })

  it('that is done just after it was shown stays long enough not to flash', () => {
    const t = setUp()
    t.delayed.setBusy(true)
    t.wait(210)
    t.delayed.setBusy(false)
    t.wait(1_000)
    assert.deepEqual(t.phases, [
      [0, 'waiting'],
      [200, 'shown'],
      [500, 'finishing'],
      [900, 'idle'],
    ])
  })

  it('that goes straight on into something else is one thing', () => {
    const t = setUp()
    t.delayed.setBusy(true)
    t.wait(250)
    t.delayed.setBusy(false)
    t.wait(100)
    // Within the time it stays anyway.
    t.delayed.setBusy(true)
    t.wait(600)
    t.delayed.setBusy(false)
    t.wait(100)
    // While it finishes.
    t.delayed.setBusy(true)
    t.wait(2_000)
    assert.deepEqual(t.phases.map(([, phase]) => phase), ['waiting', 'shown', 'finishing', 'shown'])
    assert.equal(t.delayed.phase(), 'shown')
  })

  it('that is said twice is said once, and nothing happens after it was stopped', () => {
    const t = setUp()
    t.delayed.setBusy(false)
    t.delayed.setBusy(true)
    t.delayed.setBusy(true)
    t.wait(100)
    t.delayed.stop()
    t.wait(5_000)
    assert.deepEqual(t.phases, [[0, 'waiting']])
    assert.equal(t.pending(), 0)
  })
})

/* ---------------------------------------------------------------- the screen before the app */

describe('the loading screen', () => {
  const html = read('index.html').replace(/\r\n/g, '\n')
  const style = /<style>\n\s+html \{.*?<\/style>/s.exec(html)![0]
  const rules = style.replace(/\/\*.*?\*\//gs, '')
  const boot = /<div id="boot".*?<\/div>\n    <!-- stylesheet -->/s.exec(html)![0]
  const rule = (selector: string) => {
    const found = rules.split('\n').find((line) => line.trim().startsWith(`${selector} {`))
    assert.ok(found, selector)
    return found
  }

  it('is in the page itself, beside the app, before its code; it needs no script and fetches nothing', () => {
    assert.ok(html.indexOf('id="boot"') > html.indexOf('<div id="root"></div>'), 'outside the root: the app would throw it away')
    assert.ok(html.indexOf('id="boot"') < html.indexOf('src="/src/main.tsx"'))
    assert.equal([...html.matchAll(/<script\b/g)].length, 1)
    assert.ok(!/url\(|@import|@font-face|<img|href="(?!#)|src=/.test(rules + boot), 'it fetches something')
    assert.ok(!/\son\w+=/.test(boot), 'it has a script in it (the content security policy forbids that)')
  })

  it('needs no stylesheet either: in the built page that comes after it, asked for as early as ever', () => {
    const link = '<link rel="stylesheet" crossorigin href="/assets/index-a1b2.css">'
    const asBuilt = html.replace('</head>', `  ${link}\n  </head>`)
    const page = stylesheetAfterBoot(asBuilt)
    assert.equal(page.split(link).length, 2)
    assert.ok(page.indexOf(link) > page.indexOf('Still loading.') && page.indexOf(link) < page.indexOf('<noscript>'))
    const early = page.indexOf('<link rel="preload" as="style" crossorigin href="/assets/index-a1b2.css">')
    assert.ok(early > 0 && early < page.indexOf('</head>'))
    assert.ok(!page.includes('<!-- stylesheet -->'))
    assert.match(read('vite.config.ts'), /plugins: \[[^\]]*bootFirst\(\)/)
    // A build that looks different would be noticed, not shipped without styles.
    assert.throws(() => stylesheetAfterBoot(html), /found 0/)
    assert.throws(() => stylesheetAfterBoot(asBuilt.replace('</head>', `${link}</head>`)), /found 2/)
    assert.throws(() => stylesheetAfterBoot(asBuilt.replace('<!-- stylesheet -->', '')), /Expected one/)
  })

  it('shows itself at once, on every visit', () => {
    const screen = rule('#boot')
    assert.match(screen, /visibility: hidden; opacity: 0;/)
    const fade = /animation: boot-in ([\d.]+)s ease-in both/.exec(screen)
    assert.ok(fade, screen)
    assert.ok(Number(fade[1]) <= 0.4)
    assert.ok(!/animation: boot-in [\d.]+s ease-in [\d.]+s both/.test(screen), 'still delayed')
    assert.match(rules, /@keyframes boot-in \{ to \{ visibility: visible; opacity: 1; \} \}/)
    // What moves in it starts with it, with no delay.
    for (const selector of ['.boot-lit', '.boot-lit svg', '.boot-rule i']) {
      assert.match(rule(selector), /animation: [\w-]+ 9s cubic-bezier\([^)]+\) both/, selector)
    }
  })

  it('never takes a click, and covers everything while it is there', () => {
    assert.match(rule('#boot'), /position: fixed; inset: 0; z-index: 100;/)
    assert.match(rule('#boot'), /pointer-events: none;/)
  })

  it('moves nothing where less motion is asked for: the words and the line just are there', () => {
    const reduced = /@media \(prefers-reduced-motion: reduce\) \{(.*?)\n      \}/s.exec(rules)![1]!
    assert.match(reduced, /\.boot-lit, \.boot-lit svg, \.boot-rule i \{ animation: none; transform: none; \}/)
    assert.match(reduced, /#boot, #boot p \{ animation-duration: 1ms; \}/)
    // Nothing else in it is animated.
    const animated = [...rules.replace(/@media.*$/s, '').matchAll(/^\s+([#.\w -]+) \{[^}]*animation:/gm)].map((match) => match[1])
    assert.deepEqual(animated, ['#boot', '.boot-lit', '.boot-lit svg', '.boot-rule i', '#boot p'])
  })

  it('moves only what moves by itself, however busy the browser is: transforms and opacity', () => {
    const keyframes = [...rules.matchAll(/@keyframes [\w-]+ \{ to \{ ([^}]*) \} \}/g)].map((match) => match[1]!)
    assert.equal(keyframes.length, 4)
    for (const to of keyframes) for (const property of to.split(';').filter((part) => part.trim())) assert.match(property.trim(), /^(transform|opacity|visibility):/)
    // The words stay where they are: the window over them and they move by the same, the other way.
    const shift = (name: string) => Number(new RegExp(`@keyframes ${name} \\{ to \\{ transform: translateX\\((-?\\d+)%\\)`).exec(rules)![1])
    assert.equal(shift('boot-lit') + shift('boot-words'), 0)
    assert.match(rule('.boot-lit'), /transform: translateX\(-100%\)/)
    assert.match(rule('.boot-lit svg'), /transform: translateX\(100%\)/)
  })

  it('is in the theme’s colours', () => {
    const css = read('src/index.css')
    const tokens = new Set([...css.matchAll(/--color-[\w-]+:\s*(#[0-9a-f]{6})\b/g)].map((match) => match[1]))
    const used = [...(rules + boot).matchAll(/#[0-9a-f]{6}\b/g)].map((match) => match[0])
    assert.ok(used.length >= 6)
    assert.deepEqual(used.filter((color) => !tokens.has(color)), [])
  })

  it('says what it is to a screen reader, once it is there, and after a long while to everybody', () => {
    assert.match(boot, /role="status" aria-label="Loading Underrated Prompts"/)
    assert.equal([...boot.matchAll(/<svg /g)].length, [...boot.matchAll(/<svg [^>]*aria-hidden="true"/g)].length)
    assert.match(boot, /<p>Still loading\..*<\/p>/)
    assert.match(rule('#boot p'), /boot-in [\d.]+s ease-in 9s both/)
  })

  it('is small, and has every letter once', () => {
    assert.ok(boot.length + style.length < 8_000, `${boot.length + style.length} characters`)
    assert.equal([...boot.matchAll(/<path id="w\w"/g)].length, new Set('UnderratedPrompts').size)
    assert.equal([...boot.matchAll(/<use href="#w\w"/g)].length, 'UnderratedPrompts'.length)
  })

  describe('gives way to an app with its styles', () => {
    let app: Awaited<ReturnType<typeof openScreen>>
    let whenStyled: (run: () => void) => void
    before(async () => {
      app = await openScreen()
      whenStyled = (await app.load<{ whenStyled: typeof whenStyled }>('/src/lib/boot.ts')).whenStyled
    })
    after(async () => {
      await app.close()
    })
    const state = (value: DocumentReadyState) => Object.defineProperty(document, 'readyState', { value, configurable: true })
    let runs = 0
    const run = () => void (runs += 1)
    /** The page's stylesheet: on its way, or there. */
    function link(sheet: object | null): HTMLLinkElement {
      const element = document.createElement('link')
      element.setAttribute('rel', 'stylesheet')
      Object.defineProperty(element, 'sheet', { value: sheet })
      document.head.append(element)
      return element
    }
    beforeEach(() => {
      runs = 0
      state('interactive')
    })
    afterEach(() => {
      for (const element of document.querySelectorAll('link[rel="stylesheet"]')) element.remove()
      state('complete')
    })

    it('at once, if they are there, or there is nothing to wait for', () => {
      whenStyled(run)
      assert.equal(runs, 1, 'no stylesheet (the dev server)')
      link({})
      whenStyled(run)
      assert.equal(runs, 2, 'it is there')
      document.querySelector('link[rel="stylesheet"]')!.remove()
      link(null)
      state('complete')
      whenStyled(run)
      assert.equal(runs, 3, 'everything has arrived that will')
    })

    for (const how of ['load', 'error'] as const) {
      it(`once, when they ${how === 'load' ? 'arrive' : 'can’t be had'}`, () => {
        const element = link(null)
        whenStyled(run)
        assert.equal(runs, 0)
        element.dispatchEvent(new Event(how))
        assert.equal(runs, 1)
        window.dispatchEvent(new Event('load'))
        element.dispatchEvent(new Event('load'))
        assert.equal(runs, 1)
      })
    }

    it('when the page has loaded, if they had failed before anybody listened', () => {
      link(null)
      whenStyled(run)
      assert.equal(runs, 0)
      window.dispatchEvent(new Event('load'))
      assert.equal(runs, 1)
    })
  })

  describe('gives way once the animation has played and the app is there', () => {
    type Boot = { endBoot: () => void; capBoot: () => void; BOOT_FADE_MS: number; BOOT_CAP_MS: number; BOOT_MIN_MS: number }
    let lib: Boot
    let app: Awaited<ReturnType<typeof openScreen>>
    let realNow: () => number
    before(async () => {
      app = await openScreen()
      lib = await app.load<Boot>('/src/lib/boot.ts')
      realNow = performance.now.bind(performance)
    })
    after(async () => {
      Object.defineProperty(performance, 'now', { value: realNow, configurable: true })
      await app.close()
    })
    afterEach(() => {
      document.getElementById('boot')?.remove()
      motion.reduced = false
      Object.defineProperty(performance, 'now', { value: realNow, configurable: true })
    })
    const there = () => document.getElementById('boot')
    /** The screen, as far as its own fade has got. */
    function put(style: string): HTMLElement {
      const screen = document.createElement('div')
      screen.id = 'boot'
      screen.setAttribute('style', style)
      document.body.append(screen)
      return screen
    }
    function setNow(ms: number) {
      Object.defineProperty(performance, 'now', { value: () => ms, configurable: true })
    }

    it('stays at least as long as the words take to light, about three or four seconds', () => {
      assert.ok(lib.BOOT_MIN_MS >= 3_000 && lib.BOOT_MIN_MS <= 4_000, `${lib.BOOT_MIN_MS}`)
      assert.ok(lib.BOOT_CAP_MS > lib.BOOT_MIN_MS)
      assert.ok(lib.BOOT_CAP_MS <= 30_000)
    })

    it('stays until that time if the app is ready early, then fades', async (t) => {
      const timers: Array<[() => void, number]> = []
      t.mock.method(globalThis, 'setTimeout', (run: () => void, ms: number) => {
        timers.push([run, ms])
        return timers.length
      })
      setNow(400)
      const screen = put('visibility: visible; opacity: 1')
      lib.endBoot()
      assert.equal(there(), screen)
      assert.equal(screen.style.opacity, '1')
      assert.deepEqual(
        timers.map(([, ms]) => ms),
        [lib.BOOT_MIN_MS - 400],
      )
      // Said again, it is the same wait.
      lib.endBoot()
      assert.deepEqual(
        timers.map(([, ms]) => ms),
        [lib.BOOT_MIN_MS - 400],
      )
      setNow(lib.BOOT_MIN_MS)
      timers[0]![0]()
      assert.deepEqual([screen.style.opacity, screen.style.animation, screen.style.transition], ['0', 'none', `opacity ${lib.BOOT_FADE_MS}ms ease-out`])
    })

    it('fades at once if the animation has already finished, from wherever it has got to', async () => {
      setNow(lib.BOOT_MIN_MS)
      const screen = put('visibility: visible; opacity: 0.6')
      lib.endBoot()
      assert.equal(there(), screen)
      assert.deepEqual([screen.style.opacity, screen.style.animation, screen.style.transition], ['0', 'none', `opacity ${lib.BOOT_FADE_MS}ms ease-out`])
      // Said again, it is the same fade.
      screen.style.opacity = '0.3'
      lib.endBoot()
      assert.equal(screen.style.opacity, '0.3')
      await until('it is gone', () => !there(), lib.BOOT_FADE_MS + 400)
      assert.ok(lib.BOOT_FADE_MS <= 300)
    })

    it('at once where less motion is asked for, even before the animation would have finished', () => {
      setNow(0)
      motion.reduced = true
      put('visibility: visible; opacity: 1')
      lib.endBoot()
      assert.ok(!there())
    })

    it('and where there is none, nothing happens', () => {
      lib.endBoot()
      lib.capBoot()
      assert.ok(!there())
    })

    it('when the app is there after the animation, whatever the page in it still reads', async () => {
      setNow(lib.BOOT_MIN_MS)
      put('visibility: visible; opacity: 1')
      await app.open('/skills', [])
      assert.equal(there()!.style.opacity, '0')
      await until('it is gone', () => !there(), lib.BOOT_FADE_MS + 400)
    })

    it('in any case after a few seconds of the app, even if the animation has not finished', async (t) => {
      const timers: Array<[() => void, number]> = []
      t.mock.method(globalThis, 'setTimeout', (run: () => void, ms: number) => void timers.push([run, ms]))
      setNow(0)
      put('visibility: visible; opacity: 1')
      lib.capBoot()
      assert.deepEqual(
        timers.map(([, ms]) => ms),
        [lib.BOOT_CAP_MS],
      )
      timers[0]![0]()
      assert.equal(there()!.style.opacity, '0')
    })
  })
})

/* ---------------------------------------------------------------- the line across the top */

describe('the line across the top', () => {
  type Query = { queryKey: unknown[]; state: { data?: unknown; fetchMeta?: unknown } }
  type Module = { isFirstRead: (query: Query) => boolean; ProgressLine: ComponentType<{ phase: Phase }>; TOP_PROGRESS: { delay: number; min: number; finish: number } }
  let app: Awaited<ReturnType<typeof openScreen>>
  let top: Module
  before(async () => {
    app = await openScreen()
    top = await app.load<Module>('/src/components/layout/TopProgress.tsx')
  })
  after(async () => {
    await app.close()
  })
  afterEach(async () => {
    await app.leave()
    motion.reduced = false
  })
  const line = () => all('[role="progressbar"]')[0]

  it('waits a moment, stays a moment', () => {
    assert.ok(top.TOP_PROGRESS.delay >= 150 && top.TOP_PROGRESS.delay <= 300)
    assert.ok(top.TOP_PROGRESS.min >= 250)
  })

  it('is about what is read for the first time, or one page more of it: not what is read again, nor what is beside the page', () => {
    const query = (key: string, state: Query['state']) => top.isFirstRead({ queryKey: [key, 'x'], state })
    for (const key of ['feed', 'trending', 'prompt', 'skills', 'skill', 'creator', 'search-index', 'my-submissions', 'admin-queue']) {
      assert.equal(query(key, {}), true, key)
      assert.equal(query(key, { data: [] }), false, key)
    }
    assert.equal(query('feed', { data: {}, fetchMeta: { fetchMore: { direction: 'forward' } } }), true)
    for (const key of ['me', 'site-stats', 'related', 'finder-tools']) assert.equal(query(key, {}), false, key)
  })

  it('is there only while something is shown', async () => {
    for (const phase of ['idle', 'waiting'] as const) {
      await app.show(h(top.ProgressLine, { phase }))
      assert.ok(!line(), phase)
    }
    for (const phase of ['shown', 'finishing'] as const) {
      await app.show(h(top.ProgressLine, { phase }))
      assert.equal(line()!.getAttribute('aria-label'), 'Loading', phase)
      assert.match(line()!.className, /pointer-events-none fixed inset-x-0 top-0/)
      assert.equal(/\bopacity-0\b/.test(line()!.className), phase === 'finishing')
    }
  })

  it('a slow page shows it, and it goes when the page is there; a quick one shows nothing', async () => {
    type Api = { getSkills: () => Promise<unknown[]> }
    const { mockApi } = await app.load<{ mockApi: Api }>('/src/lib/api/mock/server.ts')
    const real = mockApi.getSkills
    let finish: (skills: unknown[]) => void = () => undefined
    let asked = 0
    try {
      mockApi.getSkills = async () => []
      await app.open('/skills', [])
      await settle(top.TOP_PROGRESS.delay + 120)
      assert.ok(!line(), 'it was quick')

      mockApi.getSkills = () => {
        asked = Date.now()
        return new Promise((resolve) => (finish = resolve))
      }
      await app.open('/skills', [])
      await until('the line is there', line)
      assert.ok(Date.now() - asked >= top.TOP_PROGRESS.delay - 20, 'too soon')
      assert.equal(all('[aria-label="Loading skills"]').length, 1)
      await act(async () => finish([]))
      await until('it is gone', () => !line())
      assert.equal(all('[aria-label="Loading skills"]').length, 0)
    } finally {
      mockApi.getSkills = real
    }
  })

  it('runs, unless less motion is asked for: then it is simply there', async (t) => {
    const moves: Keyframe[][] = []
    const animate = t.mock.fn((frames: Keyframe[]) => {
      moves.push(frames)
      return { cancel: () => undefined, finished: Promise.resolve() }
    })
    Object.defineProperty(HTMLElement.prototype, 'animate', { value: animate, configurable: true })
    try {
      await app.show(h(top.ProgressLine, { phase: 'shown' }))
      assert.deepEqual(moves, [[{ transform: 'scaleX(0)' }, { transform: 'scaleX(0.94)' }]])
      await app.leave()
      moves.length = 0
      motion.reduced = true
      await app.show(h(top.ProgressLine, { phase: 'shown' }))
      assert.ok(line())
      await app.leave()
      assert.deepEqual(moves, [])
    } finally {
      delete (HTMLElement.prototype as unknown as { animate?: unknown }).animate
    }
    // Its fade is for those who like things to move, too.
    assert.match(read('src/components/layout/TopProgress.tsx'), /motion-safe:transition-opacity/)
  })
})

/* ---------------------------------------------------------------- skeletons */

describe('a page before its code is there', () => {
  let app: Awaited<ReturnType<typeof openScreen>>
  let routes: RouteObject[]
  before(async () => {
    app = await openScreen()
    routes = (await app.load<{ routes: RouteObject[] }>('/src/routes.tsx')).routes
  })
  after(async () => {
    await app.close()
  })
  afterEach(() => app.leave())

  const pages = () => routes[0]!.children!

  it('has something to show, on every page that has to load its code', () => {
    const lazy = pages().filter((page) => page.lazy)
    assert.ok(lazy.length >= 13)
    for (const page of lazy) assert.equal(typeof page.HydrateFallback, 'function', String(page.path))
  })

  for (const [address, label] of [
    ['/p/some-prompt-Px1Px1Px1P', 'Loading the prompt'],
    ['/skills/some-skill-Sx1Sx1Sx1S', 'Loading the skill'],
    ['/skills', 'Loading skills'],
    ['/trending', 'Loading trending prompts'],
    ['/saved', 'Loading what you saved'],
    ['/u/ann', 'Loading profile'],
    ['/share', 'Loading'],
  ] as const) {
    it(`${address}: the shell that is there already, and its own skeleton in it`, async () => {
      const held = new Promise<never>(() => undefined)
      const stuck: RouteObject[] = [{ ...routes[0], children: pages().map((page) => (page.lazy ? { ...page, lazy: () => held } : page)) } as RouteObject]
      const router = createMemoryRouter(stuck, { initialEntries: [address] })
      await app.showRouter(h(RouterProvider, { router }) as ReactElement)
      assert.ok(all('nav[aria-label="Main"]').length >= 1, 'no shell')
      const status = all('main [role="status"]')
      assert.deepEqual(status.map((element) => element.getAttribute('aria-label')), [label])
      assert.equal(status[0]!.getAttribute('aria-busy'), 'true')
      // It says so across the top as well.
      await until('the line is there', () => all('[role="progressbar"]').length === 1)
      // And there is nothing in it to read, or to get to with the keyboard.
      assert.equal(status[0]!.textContent, '')
      assert.equal(all('a, button, input', status[0]!).length, 0)
      router.dispose()
    })
  }
})

describe('skeletons', () => {
  const sources = (dir: string): string[] =>
    readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
      const path = `${dir}/${entry.name}`
      return entry.isDirectory() ? sources(path) : /\.tsx?$/.test(entry.name) ? [path] : []
    })

  it('come in after a moment, and neither that nor their breathing happens where less motion is asked for', () => {
    const css = read('src/index.css').replace(/\r\n/g, '\n')
    assert.match(css, /\.skeleton \{\s*animation: skeleton-in [\d.]+s ease-out 0\.12s both;/)
    assert.match(css, /\.breathing \{\s*animation: skeleton-breathe [\d.]+s ease-in-out [\d.]+s infinite;/)
    assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.skeleton,\s*\.breathing \{\s*animation: none;/)
    // All of one together: no line of it moves by itself.
    assert.doesNotMatch(css.match(/\.bone \{[^}]*\}/)![0], /animation/)
  })

  it('are the only placeholders: nothing pulses on its own account, and no page shows a spinner', () => {
    const code = sources('src').filter((path) => !path.startsWith('src/lib/api/mock/'))
    assert.deepEqual(code.filter((path) => /animate-pulse/.test(read(path))), [])
    assert.deepEqual(code.filter((path) => path.startsWith('src/pages/') && /animate-spin|LoaderCircle/.test(read(path))), [])
  })

  let app: Awaited<ReturnType<typeof openScreen>>
  before(async () => {
    app = await openScreen()
  })
  after(async () => {
    await app.close()
  })
  beforeEach(async () => {
    await app.leave()
  })

  it('of a card have its lines, as tall as they are', async () => {
    type Grid = ComponentType<{ count: number }>
    const { PromptGridSkeleton } = await app.load<{ PromptGridSkeleton: Grid }>('/src/components/prompt/PromptGridSkeleton.tsx')
    const { PromptCard } = await app.load<{ PromptCard: ComponentType<{ prompt: unknown }> }>('/src/components/prompt/PromptCard.tsx')
    await app.show(h(PromptGridSkeleton, { count: 3 }))
    const bones = all('[aria-hidden="true"] > div')
    assert.equal(bones.length, 3)
    // The picture's shape, the title's room and line, and the footer under its thin line: the same in both.
    const { CARD_FOOTER } = await app.load<{ CARD_FOOTER: string }>('/src/components/prompt/PromptGridSkeleton.tsx')
    const parts = (html: string) => [html.includes('aspect-[11/8]'), html.includes('px-2 pb-3.5 pt-3'), html.includes(`class="${CARD_FOOTER}"`)]
    assert.deepEqual(parts(bones[0]!.outerHTML), [true, true, true])
    assert.ok(bones[0]!.outerHTML.includes('h-[25px]'))
    await app.show(h(PromptCard, { prompt: prompt() }))
    const card = all('article')[0]!.outerHTML
    assert.deepEqual(parts(card), [true, true, true])
    assert.ok(card.includes('leading-[25px]'))
  })

  it('of a detail page have its rules in the same places: the line above the title, the rail', async () => {
    const { DetailSkeleton } = await app.load<{ DetailSkeleton: ComponentType<{ kind: string }> }>('/src/components/detail/skeleton.tsx')
    const { Rail, Kicker } = await app.load<{ Rail: ComponentType<{ stats: null; children: null }>; Kicker: ComponentType<object> }>('/src/components/detail/parts.tsx')
    await app.show(h(DetailSkeleton, { kind: 'skill' }))
    const ruled = (html: string) => /<div class="([^"]*border-(?:b|y) border-line[^"]*)"/.exec(html)![1]!.split(/\s+/)
    const ofSkeleton = all('div').map((element) => element.className).filter((name) => /border-(b|y) border-line/.test(name))
    assert.equal(ofSkeleton.length, 2)
    await app.show(h(Kicker, { type: 'coding', typeTo: '/', verb: 'Added', date: '2026-11-01T00:00:00.000Z' } as object))
    const kicker = ruled(document.body.innerHTML)
    await app.show(h(Rail, { stats: null, children: null }))
    const rail = ruled(document.body.innerHTML)
    const spacing = (names: string[]) => names.filter((name) => /^(sm:)?(m|p)[tby]-/.test(name)).sort()
    assert.deepEqual(spacing(ofSkeleton[0]!.split(/\s+/)), spacing(kicker))
    assert.deepEqual(spacing(ofSkeleton[1]!.split(/\s+/)), spacing(rail))
  })
})
