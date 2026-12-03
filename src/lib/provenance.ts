/**
 * The provenance tag on a prompt's and a skill's page: who wrote it, where it was published, who brought it here, under
 * which licence, and what differs from the source. Everything the old byline said, sorted for the two sides of a tag.
 *
 * Pure: what the tag says is worked out here (test/provenance.test.ts); components/detail/ProvenanceTag.tsx draws it.
 */
import { authorLabel, type CreditAuthor, type CreditDetail, creditSource, licenseLabel, licenseShort } from '../contract/credit.ts'
import type { AuthorRef, CreatorPage } from './api/types'
import { formatMonth, formatNumber } from './format.ts'

/** The site's own account: what it posts was picked from elsewhere, so it curated it. (The handle is reserved.) */
export const SITE_HANDLE = 'underrated'

/** Faces on the front at most. With more people than that: one face fewer, and "+N". */
export const MAX_FACES = 4

/** Warm tones for initials, picked by the name, so the same person always has the same one. */
export const FACE_TONES = 5

export interface Face {
  /** Who it is. */
  name: string
  /** Their picture: the GitHub avatar of a GitHub account, or the poster's own. Without one (or if it fails): initials. */
  src?: string
  initials: string
  /** Which of the FACE_TONES their initials are on. */
  tone: number
}

export interface TagFront {
  faces: Face[]
  /** How many people more than there are faces. */
  more: number
  /** "No. E9vDHtzyTP": the item's ID, the one in its address. */
  number: string
  /** Short: "MIT", "Apache 2.0", "CC0". None: no licence. */
  license?: string
}

export interface Person {
  /** "@danielmiessler", or a name as it is ("Ben Camp"). */
  label: string
  url?: string
}

/** Where it was published: "openai/openai-cookbook on GitHub · examples/x.ipynb @ dfd760b", or a site. */
export interface Published {
  /** A repository ("openai/openai-cookbook"), or a site's name ("example.org", "GitHub"). */
  where: string
  /** The repository's own page (GitHub), else the source. */
  whereUrl: string
  /** "on GitHub", after a repository. */
  site?: string
  /** The file in it, and the commit (shortened) or branch it is at. */
  path?: string
  ref?: string
  /** Exactly where it is from. */
  url: string
}

export interface Poster {
  /** The site's own account curates; anybody else posts. */
  verb: 'Curated by' | 'Posted by'
  name: string
  handle: string
  /** When it was published here. */
  at: string
}

export interface TagBack {
  /** Who wrote it. None: the poster did (their own work). */
  written?: Person[]
  published?: Published
  poster: Poster
  /** In small type: what differs from the source (a credit), or what is known about the poster (their own work). */
  note?: string
  sourceUrl?: string
  /** The licence's name, and where its text is. Either may be missing. */
  license?: { label: string; url?: string }
  /** What the licence asks to be kept with a copy. */
  notice?: string
}

export interface Tag {
  front: TagFront
  back: TagBack
}

/** What a tag is made from: something published, and (for a creator's own) what is known about them. */
export interface TagSource {
  id: string
  author: AuthorRef
  credit?: CreditDetail
  publishedAt: string
}

const GITHUB_ACCOUNT = /^https?:\/\/(?:www\.)?github\.com\/([a-z\d](?:[a-z\d-]{0,38}))\/?$/i

/** "ann" for https://github.com/ann. Nothing for anything else. */
export function githubHandle(url: string | undefined): string | undefined {
  return GITHUB_ACCOUNT.exec(url ?? '')?.[1]
}

/** A GitHub account's picture, small. */
export const githubAvatar = (handle: string) => `https://github.com/${handle}.png?size=64`

/** "BC" for Ben Camp, "MO" for msingh-openai, "D" for danielmiessler. */
export function initials(name: string): string {
  const words = name
    .replace(/^@/, '')
    .split(/[\s\-_.]+/)
    .map((word) => [...word].find((char) => /[\p{L}\p{N}]/u.test(char)))
    .filter((char): char is string => Boolean(char))
  if (!words.length) return '?'
  return (words.length > 1 ? words[0]! + words.at(-1)! : words[0]!).toUpperCase()
}

/** One of FACE_TONES, by the name. */
export function toneOf(name: string): number {
  let sum = 0
  for (const char of name.toLowerCase()) sum = (sum * 31 + char.charCodeAt(0)) % 9973
  return sum % FACE_TONES
}

const face = (name: string, src: string | undefined): Face => ({ name, ...(src && { src }), initials: initials(name), tone: toneOf(name) })

/** The faces of the people who wrote it: GitHub's picture of a GitHub account, else initials. */
export function authorFaces(authors: readonly CreditAuthor[]): Pick<TagFront, 'faces' | 'more'> {
  const shown = authors.length > MAX_FACES ? MAX_FACES - 1 : authors.length
  return {
    faces: authors.slice(0, shown).map((author) => {
      const handle = githubHandle(author.url)
      return face(author.name, handle && githubAvatar(handle))
    }),
    more: authors.length - shown,
  }
}

/** Where it was published, in the words of the tag. Nothing: no source, or an address that isn't one. */
export function publishedIn(sourceUrl: string | undefined): Published | undefined {
  const source = creditSource(sourceUrl)
  if (!source || !sourceUrl) return undefined
  if (!source.repo) return { where: source.site, whereUrl: sourceUrl, url: sourceUrl }
  return {
    where: source.repo,
    whereUrl: `https://github.com/${source.repo}`,
    site: source.site,
    ...(source.path && { path: source.path }),
    ...(source.ref && { ref: source.ref }),
    url: sourceUrl,
  }
}

/** "Curated by" for the site's own account, "Posted by" for anybody else. */
export const posterOf = (author: AuthorRef, at: string): Poster => ({
  verb: author.handle === SITE_HANDLE ? 'Curated by' : 'Posted by',
  name: author.displayName,
  handle: author.handle,
  at,
})

/** What their page knows about a creator: "3 prompts · here since Oct 2026". */
export function creatorFacts({ totals, profile }: Pick<CreatorPage, 'totals' | 'profile'>): string {
  const prompts = totals.prompts > 0 && `${formatNumber(totals.prompts)} ${totals.prompts === 1 ? 'prompt' : 'prompts'}`
  return [prompts, `here since ${formatMonth(profile.joinedAt)}`].filter(Boolean).join(' · ')
}

/**
 * Both sides of the tag. `creator`: the page of a creator who posted their own work, when it has been read: their name and
 * picture as it has them, and what it knows about them.
 */
export function provenance({ id, author, credit, publishedAt }: TagSource, creator?: Pick<CreatorPage, 'totals' | 'profile'>): Tag {
  const number = `No. ${id}`
  if (!credit) {
    const name = creator?.profile.displayName ?? author.displayName
    const picture = (creator ? creator.profile.avatarUrl : author.avatarUrl) ?? undefined
    return {
      front: { faces: [face(name, picture)], more: 0, number },
      back: { poster: posterOf({ ...author, displayName: name }, publishedAt), ...(creator && { note: creatorFacts(creator) }) },
    }
  }
  const poster = posterOf(author, publishedAt)
  const { authors, sourceUrl, license, licenseUrl, changes, notice } = credit
  const published = publishedIn(sourceUrl)
  const licence = license || licenseUrl ? { label: license ? licenseLabel(license) : 'Licence', ...(licenseUrl && { url: licenseUrl }) } : undefined
  return {
    front: { ...authorFaces(authors), number, ...(license && { license: licenseShort(license) }) },
    back: {
      written: authors.map((person) => ({ label: authorLabel(person), ...(person.url && { url: person.url }) })),
      ...(published && { published }),
      poster,
      ...(changes && { note: changes }),
      ...(sourceUrl && { sourceUrl }),
      ...(licence && { license: licence }),
      ...(notice && { notice }),
    },
  }
}

/** "No. E9vDHtzyTP · MIT": the front's line, as words. */
export const frontLine = ({ number, license }: TagFront) => (license ? `${number} · ${license}` : number)
