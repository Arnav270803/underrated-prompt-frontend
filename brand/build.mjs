/**
 * Draws the icon files and the link-preview image from the mark (src/components/brand/mark.ts) into public/:
 *   favicon.svg, favicon.ico (16, 32 and 48 px), apple-touch-icon.png (180), icon-192.png, icon-512.png,
 *   icon-maskable-512.png and og-image.png (1200×630).
 * The link-preview image takes its page and text colours from the theme (src/index.css).
 * The PNGs are rendered by headless Edge or Chrome; set BROWSER to its path if neither is found.
 *
 *   npm run brand
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { MARK } from '../src/components/brand/mark.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const output = (name) => join(root, 'public', name)
const work = join(root, 'node_modules', '.cache', 'brand')
const font = join(root, 'node_modules', '@fontsource-variable', 'inter', 'files', 'inter-latin-wght-normal.woff2')

const theme = readFileSync(join(root, 'src', 'index.css'), 'utf8')
/** A theme colour, e.g. token('ink'). */
function token(name) {
  const value = new RegExp(`--color-${name}: (#[0-9a-f]{6});`, 'i').exec(theme)?.[1]
  if (!value) throw new Error(`--color-${name} is not defined in src/index.css`)
  return value
}

const browser = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((path) => path && existsSync(path))
if (!browser) throw new Error('No Edge or Chrome found. Set BROWSER to the path of one.')

/** The mark on its tile. `square`: no rounded corners, for app icons (the phone rounds them itself). */
function markSvg({ square = false } = {}) {
  const corners = square ? '' : ` rx="${MARK.radius}"`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40"${corners} fill="${MARK.tile}"/><path d="${MARK.glyph}" fill="${MARK.ink}"/></svg>\n`
}

/** Renders a page to a PNG of exactly width × height, transparent where the page has no background. */
function render(name, html, width, height = width) {
  mkdirSync(work, { recursive: true })
  const page = join(work, `${name}.html`)
  const png = join(work, `${name}.png`)
  writeFileSync(page, `<!doctype html><meta charset="utf-8">${html}`)
  rmSync(png, { force: true })
  const result = spawnSync(
    browser,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--allow-file-access-from-files',
      `--user-data-dir=${join(work, 'profile')}`,
      '--default-background-color=00000000',
      '--force-device-scale-factor=1',
      '--virtual-time-budget=5000',
      `--window-size=${width},${height}`,
      `--screenshot=${png}`,
      pathToFileURL(page).href,
    ],
    { encoding: 'utf8' },
  )
  if (!existsSync(png)) throw new Error(`Could not render ${name}:\n${result.stderr}`)
  const data = readFileSync(png)
  const [w, h] = [data.readUInt32BE(16), data.readUInt32BE(20)]
  if (w !== width || h !== height) throw new Error(`${name} came out ${w}×${h}, not ${width}×${height}`)
  return data
}

// Sized in pixels, not viewport units: headless browsers lay out small windows at a minimum width (~500px).
const icon = (name, size, options) =>
  render(name, `<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${markSvg(options)}`, size)

/** An .ico file holding PNG images. */
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length)
  head.writeUInt16LE(1, 2) // type: icon
  head.writeUInt16LE(images.length, 4)
  let offset = head.length
  images.forEach(({ size, data }, i) => {
    const entry = 6 + 16 * i
    head.writeUInt8(size % 256, entry) // width and height (0 means 256)
    head.writeUInt8(size % 256, entry + 1)
    head.writeUInt16LE(1, entry + 4) // colour planes
    head.writeUInt16LE(32, entry + 6) // bits per pixel
    head.writeUInt32LE(data.length, entry + 8)
    head.writeUInt32LE(offset, entry + 12)
    offset += data.length
  })
  return Buffer.concat([head, ...images.map((image) => image.data)])
}

/** The link-preview image: the lockup and the promise, with the glyph cropped large on the right. */
const ogImage = `<style>
  @font-face { font-family: Inter; src: url("${pathToFileURL(font).href}") format("woff2"); font-weight: 100 900; }
  html, body { margin: 0; }
  body { position: relative; width: 1200px; height: 630px; overflow: hidden; background: ${token('ink')}; color: ${token('fg')}; font-family: Inter, sans-serif; }
  .glow { position: absolute; inset: 0; background: radial-gradient(620px 520px at 980px 360px, rgb(249 116 36 / 0.2), transparent 70%); }
  .glyph { position: absolute; left: 716px; top: 112px; height: 600px; }
  .lockup { position: absolute; left: 80px; top: 70px; display: flex; align-items: center; gap: 18px; font-size: 30px; font-weight: 700; letter-spacing: -0.02em; }
  .lockup svg { width: 60px; height: 60px; }
  h1 { position: absolute; left: 80px; top: 236px; width: 660px; margin: 0; font-size: 62px; line-height: 1.04; font-weight: 700; letter-spacing: -0.035em; }
  p { position: absolute; left: 80px; top: 420px; margin: 0; font-size: 30px; font-weight: 500; letter-spacing: -0.01em; color: ${token('muted')}; }
  p b { color: ${MARK.tile}; font-weight: 600; }
</style>
<div class="glow"></div>
<svg class="glyph" viewBox="${MARK.glyphBox}"><path d="${MARK.glyph}" fill="${MARK.tile}"/></svg>
<div class="lockup">${markSvg()}Underrated Prompts</div>
<h1>Share and discover creative AI prompts.</h1>
<p>The best ones <b>rise to the top.</b></p>`

writeFileSync(output('favicon.svg'), markSvg())
writeFileSync(output('favicon.ico'), ico([16, 32, 48].map((size) => ({ size, data: icon(`favicon-${size}`, size) }))))
writeFileSync(output('apple-touch-icon.png'), icon('apple-touch-icon', 180, { square: true }))
writeFileSync(output('icon-192.png'), icon('icon-192', 192))
writeFileSync(output('icon-512.png'), icon('icon-512', 512))
writeFileSync(output('icon-maskable-512.png'), icon('icon-maskable-512', 512, { square: true }))
writeFileSync(output('og-image.png'), render('og-image', ogImage, 1200, 630))
rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
console.log('Drew public/favicon.svg, favicon.ico, apple-touch-icon.png, icon-192.png, icon-512.png,')
console.log('icon-maskable-512.png and og-image.png from src/components/brand/mark.ts.')
