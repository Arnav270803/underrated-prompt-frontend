import type { CreditAuthor, CreditDetail } from '../../contract/credit'
import type { CreatorSummary } from '../../contract/creator'
import type { VisitorSourcesResponse } from '../../contract/sources'
import type { Events } from '../event-log'

/**
 * The shapes the UI works with. The live client (./live) maps the backend's contract (src/contract, copied
 * from the backend repo) onto these; the demo (./mock) produces them directly.
 */

export type PromptType =
  | 'image'
  | 'video'
  | 'writing'
  | 'coding'
  | 'audio'
  | 'learning'
  | 'business'
  | 'productivity'
  | 'fun'
  | 'other'

export type TypeFilter = PromptType | 'all'
/** What a list of prompts covers: one type, all of them, or the admin's picks (of every type). */
export type FeedScope = TypeFilter | 'choice'
/** Every sort lists every published prompt in its scope; only the order differs. `popular` is the default. */
export type SortKey = 'popular' | 'trending' | 'underrated' | 'copied' | 'top' | 'new'
export type TrendWindow = 'day' | 'week' | 'month' | 'all'
export type PromptStatus = 'pending' | 'published' | 'rejected' | 'removed'
export type ImageRole = 'result' | 'input'

export interface PromptImage {
  /** The server's image ID (live backend); keeps the image when a submission is edited. */
  id?: string
  url: string
  /** Card-size version (live backend). Grids use it when there is one. */
  thumbUrl?: string
  width: number
  height: number
  /** `input` = the starting image a prompt needs; `result` = what the prompt produced. */
  role: ImageRole
  alt: string
}

/** Once per browser per item per day, except likes (once per browser). */
export interface PromptStats {
  likes: number
  copies: number
  /** Times its card was really seen: half on screen for a second. */
  impressions: number
  /** People who used it: opened it, copied it, or opened it in an AI tool. */
  used: number
}

export interface AuthorRef {
  handle: string
  displayName: string
  /** Their picture. Without one, the mark made from their handle is drawn. */
  avatarUrl?: string | null
}

export interface Prompt {
  /** 10-character random ID; also the last part of the URL: /p/<slug>-<id> */
  id: string
  slug: string
  title: string
  type: PromptType
  whatItDoes: string
  body: string
  /** Names of the {{blanks}} found in `body`, in order of first appearance. */
  variables: string[]
  tools: string[]
  tags: string[]
  images: PromptImage[]
  videoUrl?: string
  /** What the AI produced. Supports a ``` fenced code block, a `- [x]` checklist, or plain text with an optional `# heading`. */
  sampleOutput?: string
  tips?: string
  settings?: string
  /** Who posted it. */
  author: AuthorRef
  /** Who made it, when that is somebody else. (A card has only the first part of it: authors, source, licence.) */
  credit?: CreditDetail
  /** Picked by the admin. */
  adminChoice?: boolean
  publishedAt: string
  stats: PromptStats
}

/** One way to install a skill, or one step of it: something to copy, or something to do. */
export interface InstallStep {
  label: string
  command?: string
  text?: string
}

/** Instructions for an AI agent (a SKILL.md), as a card shows them. */
export interface Skill {
  /** Like a prompt's: 10 characters, and the last part of the URL: /skills/<slug>-<id>. No prompt has the same one. */
  id: string
  slug: string
  /** As its author calls it: "logo-design". */
  name: string
  type: PromptType
  whatItDoes: string
  /** What it made. Left out when it has none. */
  images?: PromptImage[]
  /** The first thing to copy of its install instructions. */
  command?: string
  /** What it is written in, when that isn't English. */
  language?: string
  author: AuthorRef
  credit?: CreditDetail
  adminChoice?: boolean
  publishedAt: string
  stats: Pick<PromptStats, 'impressions' | 'used'>
}

export interface SkillDetail extends Skill {
  /** The whole SKILL.md. */
  body: string
  install: InstallStep[]
  requirements?: string
  caveats: string[]
}

export interface FeedPage {
  items: Prompt[]
  nextPage: number | null
  total: number
  generatedAt: string
}

export interface RankedPrompt extends Prompt {
  rank: number
}

export interface SearchIndex {
  items: Prompt[]
  generatedAt: string
}

export interface SiteStats {
  /** Unique visitors: browsers, each counted once, ever. */
  visitors: number
  /** Browsers on the site right now. */
  live: number
  generatedAt: string
  /** Seconds until the next heartbeat, set by the server (live backend). */
  next?: number
}

export interface CreatorProfile {
  handle: string
  displayName: string
  bio: string
  links: string[]
  joinedAt: string
  /** Their picture. In your own profile it may be a short-lived private link, until the site has it. */
  avatarUrl?: string | null
}

/** A creator's pass (totals, what they make, badges), their approved prompts, and skills they posted. */
export interface CreatorPage extends CreatorSummary {
  profile: CreatorProfile
  prompts: Prompt[]
  skills: Skill[]
}

/** A picture ready to upload: square, 256 × 256, small. */
export interface AvatarImage {
  blob: Blob
  contentType: 'image/webp' | 'image/jpeg'
}

/** A creator's picture, as the admin sees it. */
export interface AvatarItem {
  handle: string
  displayName: string
  avatarUrl: string
  changedAt: string
  banned: boolean
}

export interface Submission extends Prompt {
  status: PromptStatus
  rejectReason?: string
  removedReason?: string
  createdAt: string
  updatedAt: string
}

/** A skill of one's own, whatever its state. */
export interface SkillSubmission extends SkillDetail {
  status: PromptStatus
  rejectReason?: string
  removedReason?: string
  createdAt: string
  updatedAt: string
}

/** What is uploaded of an image: its two sizes, made in the browser. */
export interface ImageFiles {
  full: Blob
  thumb: Blob
  contentType: string
}

export interface DraftImage extends PromptImage {
  id: string
  bytes: number
  /** The server's ID for an image that is there already (editing). */
  serverId?: string
  /** A new image's two files, uploaded when the form is sent (live backend). */
  files?: ImageFiles
}

export interface PromptDraft {
  title: string
  body: string
  type: PromptType
  whatItDoes: string
  tools: string[]
  tags: string[]
  images: DraftImage[]
  videoUrl: string
  sampleOutput: string
  tips: string
  settings: string
}

export interface SkillDraft {
  name: string
  type: PromptType
  whatItDoes: string
  /** Its SKILL.md. */
  body: string
  /** What installs it. Without one, its page says how to do it by hand. */
  command: string
  requirements: string
  images: DraftImage[]
}

export interface ProfileInput {
  handle: string
  displayName: string
  bio: string
  links: string[]
}

export interface Session {
  userId: string
  email: string
  name: string
  isAdmin: boolean
}

export interface SimilarPrompt {
  prompt: Prompt
  /** 0–1, trigram similarity of the prompt text (what PostgreSQL's pg_trgm computes). */
  similarity: number
}

/** About whoever shared it (live backend). */
export interface QueueAuthor {
  handle: string
  displayName: string
  banned: boolean
  approvedCount: number
}

/** What waits for review, oldest first: prompts and skills. */
export type QueueItem =
  | { kind: 'prompt'; submission: Submission; similar: SimilarPrompt[]; author?: QueueAuthor }
  | { kind: 'skill'; submission: SkillSubmission; author?: QueueAuthor }

export interface ReportItem {
  id: string
  reason: string
  note: string
  createdAt: string
  /** Open reports on the same prompt, including this one. */
  openReportsOnPrompt: number
  prompt: {
    id: string
    slug: string
    title: string
    status: PromptStatus
    author: { handle: string; displayName: string; banned: boolean }
  }
}

export type ItemKind = 'prompt' | 'skill'

/** A published prompt or skill, as the admin sees it: whether it is a pick, and whose it is. */
export interface CurationItem {
  kind: ItemKind
  id: string
  slug: string
  title: string
  type: PromptType
  /** Those on the site. (None from a backend from before the admin could change them.) */
  images?: PromptImage[]
  author: AuthorRef
  adminChoice: boolean
  credit: CreditDetail | null
  publishedAt: string
}

/** Something published, or waiting for review. */
export interface ItemRef {
  kind: ItemKind
  id: string
}

/** A credit as the admin types it: "" is left out. */
export interface CreditInput extends Required<Omit<CreditDetail, 'authors'>> {
  authors: Array<Required<CreditAuthor>>
}

/** What is left out stays as it is; a credit of null is taken away. */
export interface CurationChange {
  adminChoice?: boolean
  credit?: CreditInput | null
}

export interface MeResult {
  profile: CreatorProfile | null
  isAdmin?: boolean
  banned?: boolean
}

/** What a browser checks in with: who it is (src/lib/visitor.ts), and what it saw and used since the last report. */
export interface CheckIn extends Events {
  visitorId: string
  /** It keeps no ID, so this one ends with the page: live, but not a visitor. */
  temporary: boolean
  /** Only with the first heartbeat of an IST day: where it first came from (src/lib/source.ts). */
  source?: string
}

/** What the pages call. Two implementations: ./live (the real backend) and ./mock (the in-browser demo). */
export interface Api {
  getFeed(args: { sort: SortKey; type: FeedScope; page: number }): Promise<FeedPage>
  getTrending(window: TrendWindow): Promise<RankedPrompt[]>
  getPrompt(id: string): Promise<Prompt>
  getRelated(id: string): Promise<Prompt[]>
  getSearchIndex(): Promise<SearchIndex>
  /** Every skill, most popular first. */
  getSkills(): Promise<Skill[]>
  getSkill(id: string): Promise<SkillDetail>
  getSiteStats(): Promise<SiteStats>
  /** Checks in. Returns the counters. */
  heartbeat(input: CheckIn): Promise<SiteStats>
  /** The same report as the page is hidden or closes: nobody waits for a reply. False: it couldn't be sent. */
  leave(input: CheckIn): Promise<boolean>
  like(id: string, visitorId: string): Promise<PromptStats>
  unlike(id: string, visitorId: string): Promise<PromptStats>
  recordCopy(id: string, visitorId: string): Promise<PromptStats>
  report(input: { promptId: string; reason: string; note: string; visitorId: string }): Promise<void>
  getCreator(handle: string): Promise<CreatorPage>
  getMe(): Promise<MeResult>
  checkHandle(handle: string): Promise<{ available: boolean }>
  createProfile(input: ProfileInput): Promise<CreatorProfile>
  updateProfile(input: ProfileInput): Promise<CreatorProfile>
  /** Uploads your picture and makes it yours. Everyone else sees it once the publisher has run. */
  setAvatar(image: AvatarImage): Promise<CreatorProfile>
  removeAvatar(): Promise<CreatorProfile>
  submitPrompt(draft: PromptDraft): Promise<Submission>
  updateSubmission(id: string, draft: PromptDraft): Promise<Submission>
  getMySubmissions(): Promise<Submission[]>
  submitSkill(draft: SkillDraft): Promise<SkillSubmission>
  updateSkillSubmission(id: string, draft: SkillDraft): Promise<SkillSubmission>
  getMySkills(): Promise<SkillSubmission[]>
  /** For good: one's own, whatever state it is in, or (an admin) anybody's. */
  deleteItem(item: ItemRef): Promise<void>
  getQueue(): Promise<QueueItem[]>
  approve(item: ItemRef): Promise<void>
  reject(item: ItemRef, reason: string): Promise<void>
  remove(id: string, reason: string): Promise<void>
  getReports(): Promise<ReportItem[]>
  /** Admin: unique visitors by first-touch source, and returning visitors. */
  getVisitorSources(): Promise<VisitorSourcesResponse>
  resolveReport(id: string, action: 'dismiss' | 'actioned'): Promise<void>
  /** Creators' pictures, newest first: they go up without a review. */
  getAvatars(): Promise<AvatarItem[]>
  takeDownAvatar(handle: string): Promise<void>
  setBan(handle: string, banned: boolean, reason?: string): Promise<void>
  /** What the admin picked or credited, newest first; with a query, anything published whose title or ID has it. */
  getCuration(query: string): Promise<CurationItem[]>
  /** The Admin choice flag and the credit of something published. */
  curate(item: ItemRef, change: CurationChange): Promise<void>
  removeSkill(id: string, reason: string): Promise<void>
  /** Every image of something published, those that aren't on the site yet as well. */
  getItemImages(item: ItemRef): Promise<PromptImage[]>
  /** All of them, in their order (what is left out is deleted). `before`: those it had; if it has others by now, it fails. */
  setItemImages(item: ItemRef, images: DraftImage[], before: string[]): Promise<PromptImage[]>
}

export class ApiError extends Error {
  readonly status: number
  /** The backend's error code, e.g. "rate_limited" or "validation". */
  readonly code?: string
  /** The first problem per form field, for showing under each input. */
  readonly fields?: Record<string, string>

  constructor(message: string, status = 400, code?: string, fields?: Record<string, string>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}
