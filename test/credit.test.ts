/** Credits in this app: src/lib/credit.ts (how they are put into words is tested in the backend). */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { creditText, curated, fromCreditInput, toCreditInput } from '../src/lib/credit.ts'
import { credit } from './support/skills.ts'

describe('a search', () => {
  it('finds authors, the repository and the site in a credit', () => {
    const both = credit({ authors: [{ name: 'ann', url: 'https://github.com/ann' }, { name: 'Ben Camp' }] })
    assert.equal(creditText(both), 'ann Ben Camp ann/things GitHub')
    assert.equal(creditText({ authors: [{ name: 'ann' }], sourceUrl: 'https://www.example.org/x' }), 'ann example.org')
    assert.equal(creditText(undefined), '')
  })
})

describe('the form', () => {
  it('holds a credit and gives the same one back', () => {
    for (const given of [credit(), credit({ notice: undefined, changes: undefined }), { authors: [{ name: 'Ben Camp' }] }]) {
      assert.deepEqual(fromCreditInput(toCreditInput(given)), JSON.parse(JSON.stringify(given)))
    }
  })

  it('starts with one empty author where there is no credit yet, which is no credit', () => {
    const empty = toCreditInput(null)
    assert.deepEqual(empty.authors, [{ name: '', url: '' }])
    assert.equal(fromCreditInput(empty), undefined)
  })

  it('trims what was typed and leaves out what is empty', () => {
    const typed = { ...toCreditInput(null), authors: [{ name: ' ann ', url: ' ' }, { name: ' ', url: 'https://x.example' }], license: ' MIT ', notice: '\n' }
    assert.deepEqual(fromCreditInput(typed), { authors: [{ name: 'ann' }], license: 'MIT' })
  })
})

describe("the admin's change shows at once", () => {
  const item: { title: string; adminChoice?: boolean; credit?: ReturnType<typeof credit> } = { title: 'One', credit: credit() }

  it('the flag, without touching the credit', () => {
    assert.deepEqual(curated(item, { adminChoice: true }), { ...item, adminChoice: true })
    // Off is absent, as in the public files.
    assert.deepEqual(curated({ ...item, adminChoice: true }, { adminChoice: false }), { ...item, adminChoice: undefined })
  })

  it('the credit, without touching the flag', () => {
    const picked = { ...item, adminChoice: true }
    const changed = curated(picked, { credit: toCreditInput({ authors: [{ name: 'Ben Camp' }] }) })
    assert.deepEqual(changed, { ...picked, credit: { authors: [{ name: 'Ben Camp' }] } })
    assert.deepEqual(curated(picked, { credit: null }), { ...picked, credit: undefined })
  })

  it('nothing else', () => {
    assert.deepEqual(curated(item, {}), item)
  })
})
