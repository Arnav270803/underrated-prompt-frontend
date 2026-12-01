/** A prompt's page: the prompt is there once, and what goes around it. src/lib/prompt-page.ts, src/lib/prompt-utils.ts. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import type { ImageRole, Prompt, PromptImage } from '../src/lib/api/types.ts'
import { MORE_LIMIT, moreLists, others, pagePictures, picturesOf, totalsNow } from '../src/lib/prompt-page.ts'
import { summarize } from '../src/lib/creator.ts'
import { splitByVariables, splitForReading } from '../src/lib/prompt-utils.ts'
import { ids, prompt } from './support/prompts.ts'

const picture = (url: string, role: ImageRole = 'result'): PromptImage => ({ url, width: 10, height: 10, role, alt: '' })
const withImages = (...images: PromptImage[]): Prompt => ({ ...prompt(), images })
const list = (count: number) => Array.from({ length: count }, () => prompt())

describe('the prompt is on its page once', () => {
  it('without pictures nothing stands in for them: not its text, not its sample output', () => {
    assert.equal(pagePictures(prompt()), null)
    assert.equal(pagePictures(prompt({ sample: 'What it wrote.' })), null)
    assert.equal(pagePictures(prompt({ sample: '- [x] One\n- [x] Two' })), null)
  })

  it('the box is the only place the page puts its text', () => {
    const source = (path: string) => readFileSync(join(fileURLToPath(new URL('..', import.meta.url)), path), 'utf8')
    const page = source('src/pages/PromptPage.tsx')
    assert.equal(page.split('<PromptBox ').length - 1, 1)
    for (const path of ['src/pages/PromptPage.tsx', 'src/components/prompt/PagePictures.tsx']) {
      assert.doesNotMatch(source(path), /\.body\b|\bbody[,}]|getPreview/, path)
    }
  })
})

describe('its pictures', () => {
  it('a starting image and a result: before and after', () => {
    const before = picture('/before.webp', 'input')
    const after = picture('/after.webp')
    assert.deepEqual(pagePictures(withImages(after, before)), { kind: 'beforeAfter', before, after })
  })

  it('results only: all of them, in their order', () => {
    const images = [picture('/1.webp'), picture('/2.webp'), picture('/3.webp')]
    assert.deepEqual(pagePictures(withImages(...images)), { kind: 'images', images })
  })

  it('starting images only: all of them', () => {
    const inputs = [picture('/input.webp', 'input'), picture('/other.webp', 'input')]
    assert.deepEqual(pagePictures(withImages(...inputs)), { kind: 'images', images: inputs })
    assert.deepEqual(pagePictures(withImages(inputs[0]!)), { kind: 'images', images: [inputs[0]] })
  })

  it('before and after, and more: none of them is left out', () => {
    const [before, after] = [picture('/before.webp', 'input'), picture('/after.webp')]
    const others = [picture('/2.webp'), picture('/another-start.webp', 'input')]
    const pictures = pagePictures(withImages(after, others[0]!, before, others[1]!))
    assert.deepEqual(pictures, { kind: 'beforeAfter', before, after, more: others })
    assert.deepEqual(picturesOf(pictures!), [before, after, ...others])
    assert.deepEqual(picturesOf({ kind: 'beforeAfter', before, after }), [before, after])
    assert.deepEqual(picturesOf({ kind: 'images', images: others }), others)
  })

  it('a sample output beside pictures changes nothing: it has its own section', () => {
    const image = picture('/1.webp')
    assert.deepEqual(pagePictures({ ...withImages(image), sampleOutput: 'Text' }), { kind: 'images', images: [image] })
  })
})

describe("the creator's totals", () => {
  const first = prompt({ stats: [1, 0, 4] })
  const second = prompt({ stats: [2, 3, 10] })
  const now = (prompts: Prompt[], current: Prompt, totals = summarize(prompts).totals) => totalsNow({ totals, prompts }, current)

  it('a like and a copy on this prompt show in them at once, and go again', () => {
    const liked = { ...first, stats: { ...first.stats, likes: 2, copies: 1 } }
    assert.deepEqual(now([first], liked), { prompts: 1, likes: 2, copies: 1, impressions: 40, used: 4 })
    assert.deepEqual(now([first, second], liked), { prompts: 2, likes: 4, copies: 4, impressions: 140, used: 14 })
    assert.deepEqual(now([liked, second], first), { prompts: 2, likes: 3, copies: 3, impressions: 140, used: 14 })
  })

  it('what their file counted on top stays: it may be ahead of the cards', () => {
    const totals = { prompts: 2, likes: 9, copies: 9, impressions: 900, used: 90 }
    assert.deepEqual(now([first, second], first, totals), totals)
  })

  it('are never less than what this prompt has alone', () => {
    const totals = { prompts: 1, likes: 0, copies: 0, impressions: 0, used: 0 }
    assert.deepEqual(now([first], first, totals), { prompts: 1, likes: 1, copies: 0, impressions: 40, used: 4 })
  })

  it('are not added up when the numbers were read at different times', () => {
    const totals = { prompts: 2, likes: 10, copies: 10, impressions: 500, used: 50 }
    const unread = { ...first, stats: { likes: 0, copies: 0, impressions: 0, used: 0 } }
    const later = { ...first, stats: { likes: 4, copies: 4, impressions: 90, used: 9 } }
    assert.deepEqual(now([unread, second], later, totals), { prompts: 2, likes: 11, copies: 11, impressions: 501, used: 51 })
  })

  it('a prompt that is not in their file (yet) changes nothing', () => {
    assert.deepEqual(now([second], first), summarize([second]).totals)
  })
})

describe('the lists under it', () => {
  const current = prompt()

  it("the creator's others, newest first as they come, without this one", () => {
    const theirs = list(2)
    assert.deepEqual(ids(moreLists(current, [theirs[0]!, current, theirs[1]!], []).fromCreator), ids(theirs))
  })

  it('others like it, without this one and without what is listed under the creator already', () => {
    const theirs = list(2)
    const alike = list(2)
    const lists = moreLists(current, [current, ...theirs], [theirs[1]!, alike[0]!, current, alike[1]!])
    assert.deepEqual(ids(lists.fromCreator), ids(theirs))
    assert.deepEqual(ids(lists.alike), ids(alike))
  })

  it('a row each, filled up when some are left out', () => {
    const theirs = list(MORE_LIMIT + 2)
    const alike = list(MORE_LIMIT + 2)
    const lists = moreLists(current, theirs, [theirs[0]!, ...alike])
    assert.deepEqual(ids(lists.fromCreator), ids(theirs.slice(0, MORE_LIMIT)))
    assert.deepEqual(ids(lists.alike), ids(alike.slice(0, MORE_LIMIT)))
  })

  it("one of the creator's that has no room in their list can still be one like it", () => {
    const theirs = list(MORE_LIMIT + 1)
    assert.deepEqual(ids(moreLists(current, theirs, [theirs[MORE_LIMIT]!]).alike), [theirs[MORE_LIMIT]!.id])
  })

  it('a file that could not be read leaves its list empty', () => {
    assert.deepEqual(moreLists(current, undefined, undefined), { fromCreator: [], alike: [] })
    assert.deepEqual(others(current, undefined), [])
  })
})

describe('headings in a prompt', () => {
  const kinds = (text: string) => splitForReading(text).map((part) => [part.kind, part.kind === 'var' ? part.raw : part.value])
  const joined = (text: string) =>
    splitForReading(text)
      .map((part) => (part.kind === 'var' ? part.raw : part.value))
      .join('')

  it('stand apart from what is under them', () => {
    assert.deepEqual(kinds('# ROLE\nYou are a chef.\n\n## Rules\n- No salt'), [
      ['heading', '# ROLE\n'],
      ['text', 'You are a chef.\n\n'],
      ['heading', '## Rules\n'],
      ['text', '- No salt'],
    ])
  })

  it('may have a blank in them, and end with their line', () => {
    assert.deepEqual(kinds('# Plan for {{topic}}, in short\nStart with {{step}}.'), [
      ['heading', '# Plan for '],
      ['var', '{{topic}}'],
      ['heading', ', in short\n'],
      ['text', 'Start with '],
      ['var', '{{step}}'],
      ['text', '.'],
    ])
  })

  it("are lines that start with #'s and a space: not hashtags, not a # further in, not a line that starts with a blank", () => {
    for (const text of ['#hashtag', 'Use # for comments', ' # indented', '####### seven', '#', '# ', '{{topic}} # not one']) {
      assert.ok(!splitForReading(text).some((part) => part.kind === 'heading'), text)
    }
  })

  it('keep Windows line breaks', () => {
    assert.deepEqual(kinds('# A\r\nb\r\n'), [
      ['heading', '# A\r\n'],
      ['text', 'b\r\n'],
    ])
  })

  it('change nothing about the text, or about where its blanks are', () => {
    const texts = ['', '\n', '# a', '# a\n# b\n\nc', 'x\n# {{one}}\n{{two}}# no\n{{ three }}\n#\n# end\n', '{{a}}{{b}}\n# {{c}}']
    for (const text of texts) {
      assert.equal(joined(text), text)
      const blanks = (parts: ReturnType<typeof splitByVariables | typeof splitForReading>) => parts.flatMap((part) => (part.kind === 'var' ? [part.name] : []))
      assert.deepEqual(blanks(splitForReading(text)), blanks(splitByVariables(text)))
    }
  })
})
