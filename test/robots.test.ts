/**
 * robots.txt and the search-console tags: crawlers are allowed, /admin and /api are not, and empty
 * verification codes do not appear on the page.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import { verificationTags } from '../vite.seo.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const robots = readFileSync(join(root, 'public/robots.txt'), 'utf8')

describe('robots.txt', () => {
  it('allows crawling and points at the sitemap', () => {
    assert.match(robots, /^User-agent: \*$/m)
    assert.match(robots, /^Allow: \/$/m)
    assert.match(robots, /^Sitemap: https:\/\/www\.uprompt\.in\/sitemap\.xml$/m)
  })

  it('keeps the admin pages and the API out', () => {
    assert.match(robots, /^Disallow: \/admin$/m)
    assert.match(robots, /^Disallow: \/api$/m)
  })
})

describe('search-console tags', () => {
  it('adds nothing when the codes are missing or blank', () => {
    assert.deepEqual(verificationTags({}), [])
    assert.deepEqual(verificationTags({ VITE_GOOGLE_SITE_VERIFICATION: '', VITE_BING_SITE_VERIFICATION: '  ' }), [])
  })

  it('adds only the tags whose codes are set', () => {
    assert.deepEqual(verificationTags({ VITE_GOOGLE_SITE_VERIFICATION: ' google-token ' }), [
      { tag: 'meta', attrs: { name: 'google-site-verification', content: 'google-token' }, injectTo: 'head' },
    ])
    assert.deepEqual(
      verificationTags({
        VITE_GOOGLE_SITE_VERIFICATION: 'google-token',
        VITE_BING_SITE_VERIFICATION: 'bing-token',
      }),
      [
        { tag: 'meta', attrs: { name: 'google-site-verification', content: 'google-token' }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'msvalidate.01', content: 'bing-token' }, injectTo: 'head' },
      ],
    )
  })
})
