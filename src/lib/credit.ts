/**
 * Credits in this app: what a search finds in them, what the admin types, and what changes at once when they do. (How
 * a credit is put into words: src/contract/credit.ts.) Pure: tested by test/credit.test.ts (`npm test`).
 */
import { type Credit, type CreditDetail, creditSource } from '../contract/credit.ts'
import type { CreditInput, CurationChange } from './api/types'

/** Who made it and where it is from, for the search: "danielmiessler danielmiessler/Fabric GitHub". */
export function creditText(credit: Credit | undefined): string {
  if (!credit) return ''
  const source = creditSource(credit.sourceUrl)
  return [...credit.authors.map(({ name }) => name), source?.repo, source?.site].filter(Boolean).join(' ')
}

/** A credit as the form holds it: every field there, with nothing in those that are empty. */
export function toCreditInput(credit: CreditDetail | null | undefined): CreditInput {
  return {
    authors: credit?.authors.map(({ name, url = '' }) => ({ name, url })) ?? [{ name: '', url: '' }],
    sourceUrl: credit?.sourceUrl ?? '',
    license: credit?.license ?? '',
    licenseUrl: credit?.licenseUrl ?? '',
    changes: credit?.changes ?? '',
    notice: credit?.notice ?? '',
  }
}

/** What a form says, as the site shows it: what is empty is left out. No author: no credit. */
export function fromCreditInput(input: CreditInput): CreditDetail | undefined {
  const authors = input.authors.flatMap(({ name, url }) => {
    const author = name.trim()
    return author ? [url.trim() ? { name: author, url: url.trim() } : { name: author }] : []
  })
  if (!authors.length) return undefined
  const credit: CreditDetail = { authors }
  for (const key of ['sourceUrl', 'license', 'licenseUrl', 'changes', 'notice'] as const) {
    if (input[key].trim()) credit[key] = input[key].trim()
  }
  return credit
}

/** Something published, after the admin's change of its flag or its credit. */
export function curated<T extends { adminChoice?: boolean; credit?: CreditDetail }>(item: T, { adminChoice, credit }: CurationChange): T {
  return {
    ...item,
    ...(adminChoice !== undefined && { adminChoice: adminChoice || undefined }),
    ...(credit !== undefined && { credit: credit ? fromCreditInput(credit) : undefined }),
  }
}
