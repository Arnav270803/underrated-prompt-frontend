/**
 * The quiet cards: the numbers, how they are written, and where everything is. A prompt's card: its picture with two round
 * buttons on its corner, its title, and under a thin line who made it on the left and its numbers on the right. A skill's
 * card: the same footer, with the numbers a skill has.
 */
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { type ComponentType, createElement as h } from 'react'
import type { Prompt, Skill } from '../src/lib/api/types.ts'
import { formatCompact } from '../src/lib/format.ts'
import { buttonsIn, linksIn, openApp, textOf } from './support/app.ts'
import { prompt } from './support/prompts.ts'
import { skill } from './support/skills.ts'

let app: Awaited<ReturnType<typeof openApp>>
before(async () => {
  app = await openApp()
})
after(async () => {
  await app.close()
})

type CardProps = { prompt: Prompt; rank?: number; inert?: boolean }
const card = async (props: CardProps) => {
  const { PromptCard } = await app.load<{ PromptCard: ComponentType<CardProps> }>('/src/components/prompt/PromptCard.tsx')
  return app.render(h(PromptCard, props))
}
const skillCard = async (props: { skill: Skill; inert?: boolean }) => {
  const { SkillCard } = await app.load<{ SkillCard: ComponentType<{ skill: Skill; inert?: boolean }> }>('/src/components/skill/SkillCard.tsx')
  return app.render(h(SkillCard, props))
}
const counted = (stats: Prompt['stats']): Prompt => ({ ...prompt({ title: 'Holiday card' }), stats })
/** The footer: the last div with the thin line on top, up to what only a screen reader hears after it (a prompt's kind). */
const footerOf = (html: string) => {
  const at = html.lastIndexOf('border-t border-line')
  const start = html.lastIndexOf('<div', at)
  const kind = html.lastIndexOf('<span class="sr-only">')
  const end = kind > html.lastIndexOf('</dl>') ? kind : html.indexOf('</article>', at)
  return html.slice(start, end)
}
/** Each number: what a screen reader hears, what a resting pointer sees. */
const statsIn = (html: string) =>
  [...html.matchAll(/<div title="([^"]+)" class="flex items-center gap-\[5px\]">(.*?)<\/div>/gs)].map(([, title, inside]) => ({ title, said: textOf(inside!) }))

/* ---------------------------------------------------------------- numbers */

describe('a number on a card', () => {
  it('is short: under a thousand as it is, then 1.2k, 12.3k, 1.3M', () => {
    const cases: Array<[number, string]> = [
      [0, '0'],
      [7, '7'],
      [999, '999'],
      [1000, '1k'],
      [1234, '1.2k'],
      [1250, '1.3k'],
      [12_345, '12.3k'],
      [999_999, '1M'],
      [1_250_000, '1.3M'],
    ]
    for (const [value, short] of cases) assert.equal(formatCompact(value), short, String(value))
  })

  it('says all of it where a pointer rests on it, and what it counts to a screen reader', async () => {
    const html = await card({ prompt: counted({ impressions: 1234, likes: 48, copies: 210, used: 9 }) })
    assert.deepEqual(statsIn(html), [
      { title: 'Impressions: 1,234', said: 'Impressions 1.2k' },
      { title: 'Likes: 48', said: 'Likes 48' },
      { title: 'Copies: 210', said: 'Copies 210' },
    ])
    // Signs, not words: the words are for screen readers only.
    assert.equal(html.match(/<span class="sr-only">(Impressions|Likes|Copies)<\/span>/g)?.length, 3)
    for (const sign of ['lucide-eye', 'lucide-heart', 'lucide-copy']) assert.ok(footerOf(html).includes(sign), sign)
  })
})

/* ---------------------------------------------------------------- a prompt's card */

describe("a prompt's card", () => {
  it('has who made it on the left of its footer and its numbers, small and quiet, on the right', async () => {
    const html = await card({ prompt: counted({ impressions: 1234, likes: 48, copies: 210, used: 9 }) })
    const footer = footerOf(html)
    assert.equal(textOf(footer), '@tester Impressions 1.2k Likes 48 Copies 210')
    assert.ok(footer.indexOf('@tester') < footer.indexOf('Impressions'))
    assert.match(footer, /justify-between/)
    const row = /<dl class="([^"]*)"/.exec(footer)![1]!.split(' ')
    assert.ok(row.includes('text-[12px]') && row.includes('text-muted'), row.join(' '))
    // People used is for its page, not its card.
    assert.doesNotMatch(textOf(html), /People used/)
  })

  it('has copy and save as two small round buttons on the corner of its picture, with nothing written on them', async () => {
    const item = { ...counted({ impressions: 0, likes: 0, copies: 0, used: 0 }), images: [{ url: '/1.webp', width: 10, height: 10, role: 'result' as const, alt: '' }] }
    const html = await card({ prompt: item })
    const buttons = [...html.matchAll(/<button\b([^>]*)>(.*?)<\/button>/gs)]
    assert.deepEqual(
      buttons.map(([, attributes]) => [/aria-label="([^"]*)"/.exec(attributes!)![1], /title="([^"]*)"/.exec(attributes!)![1]]),
      [
        ['Copy “Holiday card”', 'Copy prompt'],
        ['Save “Holiday card”', 'Save'],
      ],
    )
    assert.ok(buttons.every(([, attributes, inside]) => /rounded-full/.test(attributes!) && textOf(inside!) === ''))
    // On the picture: in the same box as the image, before the title.
    const media = html.slice(html.indexOf('aspect-[11/8]'), html.indexOf('<h3'))
    assert.ok(media.includes('<img') && media.includes('Copy “Holiday card”') && media.includes('Save “Holiday card”'))
  })

  it('has its title in the serif, on two lines at most, as its one link to its page', async () => {
    const html = await card({ prompt: counted({ impressions: 0, likes: 0, copies: 0, used: 0 }) })
    assert.match(/<h3 class="([^"]*)"/.exec(html)![1]!, /\bline-clamp-2\b.*\bfont-serif\b/)
    assert.deepEqual(
      linksIn(html).map((link) => link.href),
      [`/p/${/href="\/p\/([^"]+)"/.exec(html)![1]}`, '/u/tester'],
    )
  })

  it('keeps its badge and rank, quietly, on the picture; there is no "Copy prompt" pill any more', async () => {
    const pictured = { ...counted({ impressions: 0, likes: 0, copies: 0, used: 0 }), adminChoice: true, images: [{ url: '/1.webp', width: 10, height: 10, role: 'result' as const, alt: '' }] }
    const html = await card({ prompt: pictured, rank: 2 })
    assert.match(textOf(html), /^#2 Admin choice Holiday card @tester/)
    assert.match(html, /bg-ink\/75[^"]*backdrop-blur-md[^>]*>#2</)
    assert.doesNotMatch(textOf(html), /Copy prompt/)
    // Nearly every card has the badge: on the picture it is its sign alone, its name for a screen reader and a pointer.
    assert.match(html, /<span title="Admin choice: picked by the admin" class="[^"]*size-\[26px\][^"]*"><svg[^>]*lucide-award[^>]*>.*?<\/svg><span class="sr-only">Admin choice<\/span><\/span>/s)
  })

  it('shows a text without the marks of Markdown: no # before a heading, no ** around a word', async () => {
    const { plainText } = await app.load<{ plainText: (text: string) => string }>('/src/components/prompt/previews.tsx')
    assert.equal(plainText('# Systematic Debugging\n\n## Overview\n\n**Core principle:** ALWAYS find __root__ cause'), 'Systematic Debugging\n\nOverview\n\nCore principle: ALWAYS find root cause')
    // A # in the middle of a line, or one without a space after it, is not a heading.
    assert.equal(plainText('Use C# and #hashtags'), 'Use C# and #hashtags')
    const html = await card({ prompt: { ...counted({ impressions: 0, likes: 0, copies: 0, used: 0 }), body: '# Role\n\nYou are **careful**.' } })
    assert.match(textOf(html), /^Role You are careful\. Holiday card/)
  })

  it('in a preview has no numbers, and its buttons do nothing', async () => {
    const html = await card({ prompt: counted({ impressions: 5, likes: 1, copies: 1, used: 1 }), inert: true })
    assert.deepEqual(statsIn(html), [])
    assert.ok(buttonsIn(html).length === 2 && [...html.matchAll(/<button\b[^>]*>/g)].every(([tag]) => / disabled=""/.test(tag)))
  })
})

/* ---------------------------------------------------------------- a skill's card */

describe("a skill's card", () => {
  it('has the same footer, with the numbers a skill has: impressions and people used', async () => {
    const html = await skillCard({ skill: { ...skill({ credit: undefined }), stats: { impressions: 2500, used: 31 } } })
    const footer = footerOf(html)
    assert.equal(textOf(footer), '@underrated Impressions 2.5k People used 31')
    assert.deepEqual(
      statsIn(html).map(({ title }) => title),
      ['Impressions: 2,500', 'People used: 31'],
    )
  })

  it('copies its command with a small button in the command’s own box', async () => {
    const html = await skillCard({ skill: skill() })
    const box = html.slice(html.indexOf('lucide-square-terminal'), html.indexOf('</code>') + 200)
    assert.match(box, /<button[^>]*aria-label="Copy install"/)
  })
})

/* ---------------------------------------------------------------- the pages */

describe('the pages with cards', () => {
  it('have no switch for the numbers any more: the cards always have them, quietly', async () => {
    for (const address of ['/', '/trending', '/saved', '/skills']) {
      const html = await app.open(address)
      assert.doesNotMatch(html, /aria-label="Show stats"|Stats on/, address)
    }
  })
})
