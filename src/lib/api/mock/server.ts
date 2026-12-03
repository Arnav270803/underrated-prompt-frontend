/**
 * In-browser stand-in for the backend. Everything it "stores" lives in this browser's localStorage,
 * so the whole flow (share → review → publish, likes, copies, counters) can be demoed today.
 *
 * Each method documents the real endpoint or CDN file it stands in for.
 */
import {
  ApiError,
  type AvatarImage,
  type AvatarItem,
  type CheckIn,
  type CreatorPage,
  type CreatorProfile,
  type CurationChange,
  type CurationItem,
  type DraftImage,
  type FeedPage,
  type FeedScope,
  type ItemKind,
  type ItemRef,
  type ProfileInput,
  type Prompt,
  type PromptDraft,
  type PromptImage,
  type PromptStats,
  type QueueItem,
  type RankedPrompt,
  type ReportItem,
  type SearchIndex,
  type Session,
  type SiteStats,
  type Skill,
  type SkillDetail,
  type SkillDraft,
  type SkillSubmission,
  type SortKey,
  type Submission,
  type TrendWindow,
} from '../types'
import type { VisitorSourcesResponse } from '../../../contract/sources'
import { LIMITS } from '../../catalog'
import { summarize } from '../../creator'
import { curated } from '../../credit'
import type { Events } from '../../event-log'
import { blobToDataUrl } from '../../image'
import { extractVariables, makeId, normalizeForDuplicateCheck, slugify } from '../../prompt-utils'
import { readJSON, writeJSON } from '../../storage'
import { SEED_CREATORS, SEED_PROMPTS } from './seed'
import { SEED_SKILLS } from './seed-skills'
import { similarity } from './similarity'

const PAGE_SIZE = 20

const KEYS = {
  submissions: 'up:mock:submissions',
  skills: 'up:mock:skills',
  images: 'up:mock:images',
  profiles: 'up:mock:profiles',
  likes: 'up:mock:likes',
  copies: 'up:mock:copies',
  seen: 'up:mock:seen',
  used: 'up:mock:used',
  presence: 'up:mock:presence',
  reports: 'up:mock:reports',
  bans: 'up:mock:bans',
  curation: 'up:mock:curation',
  removedSkills: 'up:mock:removed-skills',
  deleted: 'up:mock:deleted',
} as const

const RESERVED_HANDLES = new Set([
  'admin', 'api', 'data', 'share', 'profile', 'saved', 'skills', 'trending', 'about', 'help', 'support',
  'underrated', 'underratedprompts', 'moderator', 'official',
])

const wait = (min = 120, max = 320) => new Promise<void>((resolve) => setTimeout(resolve, min + Math.random() * (max - min)))
const nowIso = () => new Date().toISOString()

/* ---------------------------------------------------------------- session */

/** The demo session the AuthProvider keeps in localStorage. (The real API reads the user from the token.) */
export const DEMO_SESSION_KEY = 'up:demo-session'
const currentSession = () => readJSON<Session | null>(DEMO_SESSION_KEY, null)

function requireSession(): Session {
  const session = currentSession()
  if (!session) throw new ApiError('Sign in with Google first.', 401)
  return session
}

function requireAdmin(): Session {
  const current = requireSession()
  if (!current.isAdmin) throw new ApiError('Only admins can do that.', 403)
  return current
}

/* ---------------------------------------------------------------- storage */

interface StoredSubmission extends Submission {
  ownerId: string
}
interface StoredSkill extends SkillSubmission {
  ownerId: string
}
interface StoredProfile extends CreatorProfile {
  ownerId: string
  avatarAt?: string
}

function save(key: string, value: unknown) {
  if (!writeJSON(key, value)) {
    throw new ApiError("This browser's demo storage is full. Delete a test submission and try again.", 507)
  }
}
const loadSubmissions = () => readJSON<StoredSubmission[]>(KEYS.submissions, [])
const saveSubmissions = (list: StoredSubmission[]) => save(KEYS.submissions, list)
const loadSkills = () => readJSON<StoredSkill[]>(KEYS.skills, [])
const saveSkills = (list: StoredSkill[]) => save(KEYS.skills, list)
const loadProfiles = () => readJSON<StoredProfile[]>(KEYS.profiles, [])
const saveProfiles = (list: StoredProfile[]) => writeJSON(KEYS.profiles, list)
const readSet = (key: string) => new Set(readJSON<string[]>(key, []))
const saveSet = (key: string, set: Set<string>) => writeJSON(key, [...set])

function stripOwner<T extends { ownerId: string }>(value: T): Omit<T, 'ownerId'> {
  const { ownerId: _owner, ...rest } = value
  return rest
}

function toSubmission(stored: StoredSubmission): Submission {
  return stripOwner(stored)
}

function toPublicPrompt(stored: StoredSubmission): Prompt {
  const { ownerId: _o, status: _s, rejectReason: _r, createdAt: _c, updatedAt: _u, ...prompt } = stored
  return prompt
}

function toPublicSkill(stored: StoredSkill): SkillDetail {
  const { ownerId: _o, status: _s, rejectReason: _r, createdAt: _c, updatedAt: _u, ...skill } = stored
  return skill
}

/** What the admin changed in this browser: picks, and credits. */
const loadCuration = () => readJSON<Record<string, CurationChange>>(KEYS.curation, {})

/** And images, by the item's ID. */
const loadImages = () => readJSON<Record<string, PromptImage[]>>(KEYS.images, {})

/** Every published prompt with this browser's own likes, copies, uses and impressions added to the seed numbers. */
function allPublished(): Prompt[] {
  const curation = loadCuration()
  const images = loadImages()
  const likes = readSet(KEYS.likes)
  const copies = readSet(KEYS.copies)
  const seen = readSet(KEYS.seen)
  const used = readSet(KEYS.used)
  const deleted = readSet(KEYS.deleted)
  const fromUsers = loadSubmissions()
    .filter((s) => s.status === 'published')
    .map(toPublicPrompt)
  return [...SEED_PROMPTS.filter(({ id }) => !deleted.has(id)), ...fromUsers].map((p) => ({
    ...curated(p, curation[p.id] ?? {}),
    images: images[p.id] ?? p.images,
    author: { ...p.author, avatarUrl: avatarOf(p.author.handle) },
    stats: {
      likes: p.stats.likes + (likes.has(p.id) ? 1 : 0),
      copies: p.stats.copies + (copies.has(p.id) ? 1 : 0),
      impressions: p.stats.impressions + (seen.has(p.id) ? 1 : 0),
      used: p.stats.used + (used.has(p.id) ? 1 : 0),
    },
  }))
}

/** The same for skills, most popular first. */
function allSkills(): SkillDetail[] {
  const curation = loadCuration()
  const images = loadImages()
  const removed = new Set([...readSet(KEYS.removedSkills), ...readSet(KEYS.deleted)])
  const seen = readSet(KEYS.seen)
  const used = readSet(KEYS.used)
  const fromUsers = loadSkills()
    .filter((s) => s.status === 'published')
    .map(toPublicSkill)
  return [...SEED_SKILLS, ...fromUsers]
    .filter(({ id }) => !removed.has(id))
    .map((s) => ({
      ...curated(s, curation[s.id] ?? {}),
      // (None is no list at all, as the real ones have it.)
      images: (images[s.id] ?? s.images ?? []).length ? (images[s.id] ?? s.images) : undefined,
      stats: {
        impressions: s.stats.impressions + (seen.has(s.id) ? 1 : 0),
        used: s.stats.used + (used.has(s.id) ? 1 : 0),
      },
    }))
    .sort((a, b) => b.stats.impressions + 50 * b.stats.used - (a.stats.impressions + 50 * a.stats.used))
}

const toCuration = (kind: ItemKind, title: string, item: Prompt | Skill): CurationItem => ({
  kind,
  id: item.id,
  slug: item.slug,
  title,
  type: item.type,
  images: item.images ?? [],
  author: item.author,
  adminChoice: item.adminChoice === true,
  credit: item.credit ?? null,
  publishedAt: item.publishedAt,
})

function findPublished(id: string): Prompt {
  const prompt = allPublished().find((p) => p.id === id)
  if (!prompt) throw new ApiError('That prompt was not found.', 404)
  return prompt
}

/* ---------------------------------------------------------------- ranking (the backend will do this in SQL) */

const hoursSince = (iso: string, now: number) => Math.max(0, (now - Date.parse(iso)) / 3_600_000)
/** As the backend's publisher (src/core/ranking.ts): an impression is worth 1, a use 50. */
const points = (p: Prompt) => p.stats.impressions + 50 * p.stats.used

const SCORERS: Record<SortKey, (p: Prompt, now: number) => number> = {
  popular: (p) => points(p) + 150 * p.stats.likes,
  // The demo has no daily history, so a prompt's age stands in for it.
  trending: (p, now) => points(p) / Math.pow(hoursSince(p.publishedAt, now) + 2, 1.3),
  underrated: (p) => (p.stats.likes + 2 * p.stats.copies + 1) / (Math.max(p.stats.impressions, p.stats.used) + 120),
  copied: (p) => p.stats.copies,
  top: (p) => p.stats.likes,
  new: (p) => Date.parse(p.publishedAt),
}

/** Every prompt stays; a tie goes to the newer one. */
function sortPrompts(list: Prompt[], sort: SortKey): Prompt[] {
  const now = Date.now()
  const score = SCORERS[sort]
  return [...list].sort((a, b) => score(b, now) - score(a, now) || Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
}

const WINDOW_HOURS: Record<Exclude<TrendWindow, 'all'>, number> = { day: 24, week: 168, month: 720 }

function jitter(seed: string): number {
  let hash = 2166136261
  for (const char of seed) {
    hash ^= char.charCodeAt(0)
    hash = Math.imul(hash, 16777619)
  }
  return 0.85 + (((hash >>> 0) % 1000) / 1000) * 0.3
}

function windowScore(p: Prompt, window: TrendWindow, now: number): number {
  if (window === 'all') return points(p)
  return points(p) * Math.exp(-hoursSince(p.publishedAt, now) / WINDOW_HOURS[window]) * jitter(p.id + window)
}

/* ---------------------------------------------------------------- presence (visitors + live) */

interface PresenceState {
  visitors: number
  seen: string[]
  live: number
  lastTick: number
}

function readPresence(): PresenceState {
  return readJSON<PresenceState>(KEYS.presence, { visitors: 41_927, seen: [], live: 24, lastTick: Date.now() })
}

/** Simulates the rest of the world: a few new visitors each minute and a drifting live count. */
function tick(state: PresenceState, now: number) {
  const minutes = Math.min(30, Math.floor((now - state.lastTick) / 60_000))
  for (let i = 0; i < minutes; i++) {
    state.visitors += Math.floor(Math.random() * 4)
    state.live = Math.max(9, Math.min(48, state.live + Math.round((Math.random() - 0.5) * 6)))
  }
  if (minutes > 0) state.lastTick = now
}

const statsOf = (state: PresenceState): SiteStats => ({ visitors: state.visitors, live: state.live, generatedAt: nowIso() })

/** This browser's impressions and uses: each prompt once. */
function recordEvents({ seen, used }: Events) {
  for (const [key, ids] of [
    [KEYS.seen, seen],
    [KEYS.used, used],
  ] as const) {
    if (ids.length) saveSet(key, new Set([...readSet(key), ...ids]))
  }
}

/* ---------------------------------------------------------------- helpers for creators */

function findProfile(handle: string): CreatorProfile | undefined {
  const h = handle.toLowerCase()
  const seedProfile = SEED_CREATORS.find((c) => c.handle === h)
  if (seedProfile) return seedProfile
  const stored = loadProfiles().find((p) => p.handle === h)
  return stored ? stripOwner(stored) : undefined
}

function myProfile(current: Session): StoredProfile | undefined {
  return loadProfiles().find((p) => p.ownerId === current.userId)
}

/** Gives a profile a picture, or takes it away (the author of its prompts shows it too). */
function changeAvatar(match: (profile: StoredProfile) => boolean, avatarUrl: string | null): StoredProfile {
  const profiles = loadProfiles()
  const profile = profiles.find(match)
  if (!profile) throw new ApiError('Create your profile first.', 404)
  profile.avatarUrl = avatarUrl
  profile.avatarAt = nowIso()
  if (!saveProfiles(profiles)) throw new ApiError("This browser's demo storage is full. Delete a test submission and try again.", 507)
  return profile
}

/** The picture of someone who signed in here, or none. */
const avatarOf = (handle: string) => loadProfiles().find((p) => p.handle === handle)?.avatarUrl ?? undefined

function handleTaken(handle: string, exceptOwner?: string): boolean {
  const h = handle.toLowerCase()
  return (
    RESERVED_HANDLES.has(h) ||
    SEED_CREATORS.some((c) => c.handle === h) ||
    loadProfiles().some((p) => p.handle === h && p.ownerId !== exceptOwner)
  )
}

function assertNotDuplicate(body: string, exceptId?: string) {
  const normalized = normalizeForDuplicateCheck(body)
  const pending = loadSubmissions().filter((s) => s.status === 'pending' && s.id !== exceptId)
  const duplicate = [...allPublished(), ...pending].find(
    (p) => p.id !== exceptId && normalizeForDuplicateCheck(p.body) === normalized,
  )
  if (duplicate) throw new ApiError(`This exact prompt is already on the site: “${duplicate.title}”.`, 409)
}

/** (Each keeps an ID, so the admin's editor can tell them apart.) */
const toImages = (images: DraftImage[]): PromptImage[] =>
  images.map(({ id, serverId, url, width, height, role, alt }) => ({ id: serverId ?? id, url, width, height, role, alt: alt.trim() }))

/** As on the real backend: prompts and skills count together. */
function assertMayShare(userId: string) {
  const mine = [...loadSubmissions(), ...loadSkills()].filter((s) => s.ownerId === userId)
  if (mine.filter((s) => s.status === 'pending').length >= LIMITS.pendingPerUser) {
    throw new ApiError(`You already have ${LIMITS.pendingPerUser} submissions waiting for review. Please wait for those first.`, 429)
  }
  const dayAgo = Date.now() - 24 * 3_600_000
  if (mine.filter((s) => Date.parse(s.createdAt) > dayAgo).length >= LIMITS.submissionsPerDay) {
    throw new ApiError(`You can share up to ${LIMITS.submissionsPerDay} prompts and skills a day. Try again tomorrow.`, 429)
  }
}

function assertNewSkill(body: string, exceptId?: string) {
  const normalized = normalizeForDuplicateCheck(body)
  const pending = loadSkills().filter((s) => s.status === 'pending')
  const same = [...allSkills(), ...pending].find((s) => s.id !== exceptId && normalizeForDuplicateCheck(s.body) === normalized)
  if (same) throw new ApiError(`This exact skill is already on the site: “${same.name}”.`, 409)
}

function applySkillDraft(target: StoredSkill, draft: SkillDraft) {
  const command = draft.command.trim()
  target.name = draft.name.trim()
  target.slug = slugify(draft.name)
  target.type = draft.type
  target.whatItDoes = draft.whatItDoes.trim()
  target.body = draft.body.trim()
  target.command = command || undefined
  target.install = command
    ? [{ label: 'Install', command }]
    : [{ label: 'By hand', text: `Save the SKILL.md below as ${target.slug}/SKILL.md in your agent’s skills folder.` }]
  target.requirements = draft.requirements.trim() || undefined
  target.images = draft.images.length ? toImages(draft.images) : undefined
}

function applyDraft(target: StoredSubmission, draft: PromptDraft) {
  target.title = draft.title.trim()
  target.slug = slugify(draft.title)
  target.type = draft.type
  target.whatItDoes = draft.whatItDoes.trim()
  target.body = draft.body.trim()
  target.variables = extractVariables(target.body)
  target.tools = draft.tools
  target.tags = draft.tags
  target.images = toImages(draft.images)
  target.videoUrl = draft.videoUrl.trim() || undefined
  target.sampleOutput = draft.sampleOutput.trim() || undefined
  target.tips = draft.tips.trim() || undefined
  target.settings = draft.settings.trim() || undefined
}

/** Changes something that waits for review. */
function decide({ kind, id }: ItemRef, change: (stored: StoredSubmission | StoredSkill) => void) {
  const prompts = loadSubmissions()
  const skills = loadSkills()
  const stored = (kind === 'prompt' ? prompts : skills).find((s) => s.id === id)
  if (stored?.status !== 'pending') throw new ApiError(`That ${kind} is no longer waiting for review.`, 409)
  change(stored)
  stored.updatedAt = nowIso()
  if (kind === 'prompt') saveSubmissions(prompts)
  else saveSkills(skills)
}

/** The images of something published. (The seed's have no IDs: their address does.) */
function imagesOf({ kind, id }: ItemRef): PromptImage[] {
  const item = kind === 'prompt' ? allPublished().find((p) => p.id === id) : allSkills().find((s) => s.id === id)
  if (!item) throw new ApiError(`That ${kind} isn’t published.`, 404)
  return (item.images ?? []).map((image) => ({ ...image, id: image.id ?? image.url }))
}

/* ---------------------------------------------------------------- the API */

export const mockApi = {
  /** CDN: /data/feed/<sort>/<type>/<page>.json, written by the publisher. */
  async getFeed({ sort, type, page }: { sort: SortKey; type: FeedScope; page: number }): Promise<FeedPage> {
    await wait()
    const list = sortPrompts(
      allPublished().filter((p) => type === 'all' || (type === 'choice' ? p.adminChoice : p.type === type)),
      sort,
    )
    const start = (page - 1) * PAGE_SIZE
    return {
      items: list.slice(start, start + PAGE_SIZE),
      nextPage: start + PAGE_SIZE < list.length ? page + 1 : null,
      total: list.length,
      generatedAt: nowIso(),
    }
  },

  /** CDN: /data/trending/<window>.json */
  async getTrending(window: TrendWindow): Promise<RankedPrompt[]> {
    await wait()
    const now = Date.now()
    return [...allPublished()]
      .sort((a, b) => windowScore(b, window, now) - windowScore(a, window, now))
      .slice(0, 15)
      .map((p, i) => ({ ...p, rank: i + 1 }))
  },

  /** CDN: /data/p/<id>.json */
  async getPrompt(id: string): Promise<Prompt> {
    await wait(80, 200)
    return findPublished(id)
  },

  /** Part of /data/p/<id>.json in production. */
  async getRelated(id: string): Promise<Prompt[]> {
    await wait(80, 200)
    const all = allPublished()
    const current = all.find((p) => p.id === id)
    if (!current) return []
    const now = Date.now()
    return all
      .filter((p) => p.id !== id)
      .map((p) => {
        const sharedTags = p.tags.filter((t) => current.tags.includes(t)).length
        const sameType = p.type === current.type ? 2 : 0
        return { p, score: sameType + sharedTags * 1.5 + Math.log10(1 + SCORERS.trending(p, now)) }
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map(({ p }) => p)
  },

  /** CDN: /data/search/index.json */
  async getSearchIndex(): Promise<SearchIndex> {
    await wait(60, 160)
    return { items: allPublished(), generatedAt: nowIso() }
  },

  /** CDN: /data/skills/index.json */
  async getSkills(): Promise<Skill[]> {
    await wait()
    return allSkills()
  },

  /** CDN: /data/skills/<id>.json */
  async getSkill(id: string): Promise<SkillDetail> {
    await wait(80, 200)
    const skill = allSkills().find((s) => s.id === id)
    if (!skill) throw new ApiError('That skill was not found.', 404)
    return skill
  },

  /** CDN: /data/stats.json */
  async getSiteStats(): Promise<SiteStats> {
    await wait(40, 120)
    const state = readPresence()
    tick(state, Date.now())
    writeJSON(KEYS.presence, state)
    return statsOf(state)
  },

  /** POST /api/presence — the once-a-minute heartbeat. Also records what was seen and used. */
  async heartbeat({ visitorId, temporary, ...events }: CheckIn): Promise<SiteStats> {
    await wait(60, 160)
    const state = readPresence()
    tick(state, Date.now())
    if (!temporary && !state.seen.includes(visitorId)) {
      state.seen.push(visitorId)
      state.visitors += 1
    }
    writeJSON(KEYS.presence, state)
    recordEvents(events)
    return statsOf(state)
  },

  /** POST /api/presence (leaving) — the last report of a page that is hidden or closing. */
  async leave({ seen, used }: CheckIn): Promise<boolean> {
    recordEvents({ seen, used })
    return true
  },

  /** PUT /api/prompts/:id/like — one like per browser. */
  async like(id: string, visitorId: string): Promise<PromptStats> {
    await wait(80, 180)
    if (!readPresence().seen.includes(visitorId)) throw new ApiError('Unknown visitor.', 403)
    const likes = readSet(KEYS.likes)
    likes.add(id)
    saveSet(KEYS.likes, likes)
    return findPublished(id).stats
  },

  /** DELETE /api/prompts/:id/like */
  async unlike(id: string, _visitorId: string): Promise<PromptStats> {
    await wait(80, 180)
    const likes = readSet(KEYS.likes)
    likes.delete(id)
    saveSet(KEYS.likes, likes)
    return findPublished(id).stats
  },

  /** POST /api/prompts/:id/copy — counted once per browser. */
  async recordCopy(id: string, _visitorId: string): Promise<PromptStats> {
    await wait(60, 140)
    const copies = readSet(KEYS.copies)
    copies.add(id)
    saveSet(KEYS.copies, copies)
    recordEvents({ seen: [], used: [id] })
    return findPublished(id).stats
  },

  /** POST /api/reports */
  async report(input: { promptId: string; reason: string; note: string; visitorId: string }): Promise<void> {
    await wait(150, 300)
    const reports = readJSON<Array<typeof input & { at: string }>>(KEYS.reports, [])
    reports.push({ ...input, at: nowIso() })
    writeJSON(KEYS.reports, reports)
  },

  /** CDN: /data/u/<handle>.json */
  async getCreator(handle: string): Promise<CreatorPage> {
    await wait()
    const profile = findProfile(handle)
    if (!profile) throw new ApiError('That creator was not found.', 404)
    const prompts = sortPrompts(
      allPublished().filter((p) => p.author.handle === profile.handle),
      'new',
    )
    return { profile, prompts, skills: allSkills().filter((s) => s.author.handle === profile.handle), ...summarize(prompts) }
  },

  /* ---- signed-in creator ---- */

  /** GET /api/me */
  async getMe(): Promise<{ profile: CreatorProfile | null; isAdmin: boolean }> {
    const current = requireSession()
    await wait(80, 180)
    const profile = myProfile(current)
    return { profile: profile ? stripOwner(profile) : null, isAdmin: current.isAdmin }
  },

  async checkHandle(handle: string): Promise<{ available: boolean }> {
    await wait(150, 300)
    return { available: !handleTaken(handle, currentSession()?.userId) }
  },

  /** POST /api/me */
  async createProfile(input: ProfileInput): Promise<CreatorProfile> {
    const current = requireSession()
    await wait(200, 400)
    if (myProfile(current)) throw new ApiError('You already have a profile.', 409)
    if (handleTaken(input.handle, current.userId)) throw new ApiError('That handle is taken. Try another one.', 409)
    const profile: StoredProfile = { ...input, joinedAt: nowIso(), ownerId: current.userId }
    saveProfiles([...loadProfiles(), profile])
    return stripOwner(profile)
  },

  /** PATCH /api/me */
  async updateProfile(input: ProfileInput): Promise<CreatorProfile> {
    const current = requireSession()
    await wait(200, 400)
    const profiles = loadProfiles()
    const index = profiles.findIndex((p) => p.ownerId === current.userId)
    const existing = profiles[index]
    if (!existing) throw new ApiError('Create your profile first.', 404)
    if (input.handle !== existing.handle && handleTaken(input.handle, current.userId)) {
      throw new ApiError('That handle is taken. Try another one.', 409)
    }
    const updated: StoredProfile = { ...existing, ...input }
    profiles[index] = updated
    saveProfiles(profiles)
    // Keep the author name on this creator's prompts in sync.
    const submissions = loadSubmissions().map((s) =>
      s.ownerId === current.userId ? { ...s, author: { handle: updated.handle, displayName: updated.displayName } } : s,
    )
    saveSubmissions(submissions)
    return stripOwner(updated)
  },

  /** PUT /api/me/avatar (the upload before it has nowhere to go here). */
  async setAvatar({ blob }: AvatarImage): Promise<CreatorProfile> {
    const current = requireSession()
    await wait(400, 800)
    return stripOwner(changeAvatar((p) => p.ownerId === current.userId, await blobToDataUrl(blob)))
  },

  /** DELETE /api/me/avatar */
  async removeAvatar(): Promise<CreatorProfile> {
    const current = requireSession()
    await wait(150, 300)
    return stripOwner(changeAvatar((p) => p.ownerId === current.userId, null))
  },

  /** POST /api/prompts */
  async submitPrompt(draft: PromptDraft): Promise<Submission> {
    const current = requireSession()
    await wait(350, 650)
    const profile = myProfile(current)
    if (!profile) throw new ApiError('Create your profile first.', 403)

    const submissions = loadSubmissions()
    assertMayShare(current.userId)
    assertNotDuplicate(draft.body)

    const time = nowIso()
    const stored: StoredSubmission = {
      id: makeId(),
      slug: '',
      title: '',
      type: draft.type,
      whatItDoes: '',
      body: '',
      variables: [],
      tools: [],
      tags: [],
      images: [],
      author: { handle: profile.handle, displayName: profile.displayName },
      publishedAt: time,
      stats: { likes: 0, copies: 0, impressions: 0, used: 0 },
      status: 'pending',
      createdAt: time,
      updatedAt: time,
      ownerId: current.userId,
    }
    applyDraft(stored, draft)
    saveSubmissions([stored, ...submissions])
    return toSubmission(stored)
  },

  /** PATCH /api/prompts/:id — only while pending or rejected; sends it back to review. */
  async updateSubmission(id: string, draft: PromptDraft): Promise<Submission> {
    const current = requireSession()
    await wait(300, 600)
    const submissions = loadSubmissions()
    const stored = submissions.find((s) => s.id === id && s.ownerId === current.userId)
    if (!stored) throw new ApiError('That submission was not found.', 404)
    if (stored.status !== 'pending' && stored.status !== 'rejected') {
      throw new ApiError('Published prompts can’t be edited.', 409)
    }
    assertNotDuplicate(draft.body, id)
    applyDraft(stored, draft)
    stored.status = 'pending'
    stored.rejectReason = undefined
    stored.updatedAt = nowIso()
    saveSubmissions(submissions)
    return toSubmission(stored)
  },

  /** GET /api/me/prompts */
  async getMySubmissions(): Promise<Submission[]> {
    const current = requireSession()
    await wait(100, 220)
    return loadSubmissions()
      .filter((s) => s.ownerId === current.userId)
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
      .map(toSubmission)
  },

  /** POST /api/skills */
  async submitSkill(draft: SkillDraft): Promise<SkillSubmission> {
    const current = requireSession()
    await wait(350, 650)
    const profile = myProfile(current)
    if (!profile) throw new ApiError('Create your profile first.', 403)
    assertMayShare(current.userId)
    assertNewSkill(draft.body)
    const time = nowIso()
    const stored: StoredSkill = {
      id: makeId(),
      slug: '',
      name: '',
      type: draft.type,
      whatItDoes: '',
      body: '',
      install: [],
      caveats: [],
      author: { handle: profile.handle, displayName: profile.displayName },
      publishedAt: time,
      stats: { impressions: 0, used: 0 },
      status: 'pending',
      createdAt: time,
      updatedAt: time,
      ownerId: current.userId,
    }
    applySkillDraft(stored, draft)
    saveSkills([stored, ...loadSkills()])
    return stripOwner(stored)
  },

  /** PATCH /api/skills/:id — only while pending or rejected; sends it back to review. */
  async updateSkillSubmission(id: string, draft: SkillDraft): Promise<SkillSubmission> {
    const current = requireSession()
    await wait(300, 600)
    const skills = loadSkills()
    const stored = skills.find((s) => s.id === id && s.ownerId === current.userId)
    if (!stored) throw new ApiError('That submission was not found.', 404)
    if (stored.status !== 'pending' && stored.status !== 'rejected') throw new ApiError('Published skills can’t be edited.', 409)
    assertNewSkill(draft.body, id)
    applySkillDraft(stored, draft)
    stored.status = 'pending'
    stored.rejectReason = undefined
    stored.updatedAt = nowIso()
    saveSkills(skills)
    return stripOwner(stored)
  },

  /** GET /api/me/skills */
  async getMySkills(): Promise<SkillSubmission[]> {
    const current = requireSession()
    await wait(100, 220)
    return loadSkills()
      .filter((s) => s.ownerId === current.userId)
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
      .map((s) => stripOwner(s))
  },

  /** DELETE /api/prompts/:id · /api/skills/:id — one's own, or (the admin) anybody's. */
  async deleteItem({ kind, id }: ItemRef): Promise<void> {
    const current = requireSession()
    await wait(300, 600)
    const prompts = loadSubmissions()
    const skills = loadSkills()
    const shared = (kind === 'prompt' ? prompts : skills).find((s) => s.id === id)
    const seeded = (kind === 'prompt' ? SEED_PROMPTS : SEED_SKILLS).some((s) => s.id === id) && !readSet(KEYS.deleted).has(id)
    if (!shared && !seeded) throw new ApiError(`That ${kind} was not found.`, 404, 'not_found')
    if (shared?.ownerId !== current.userId && !current.isAdmin) {
      throw new ApiError(`Only whoever posted a ${kind} can delete it.`, 403, 'forbidden')
    }
    if (seeded) saveSet(KEYS.deleted, new Set([...readSet(KEYS.deleted), id]))
    else if (kind === 'prompt') saveSubmissions(prompts.filter((s) => s.id !== id))
    else saveSkills(skills.filter((s) => s.id !== id))
    // And what this browser kept about it.
    for (const key of [KEYS.likes, KEYS.copies, KEYS.seen, KEYS.used]) {
      const ids = readSet(key)
      if (ids.delete(id)) saveSet(key, ids)
    }
    for (const key of [KEYS.curation, KEYS.images]) {
      const { [id]: _gone, ...rest } = readJSON<Record<string, unknown>>(key, {})
      writeJSON(key, rest)
    }
    writeJSON(
      KEYS.reports,
      readJSON<Array<{ promptId: string }>>(KEYS.reports, []).filter((report) => report.promptId !== id),
    )
  },

  /* ---- admin ---- */

  /** GET /api/admin/queue — oldest first, with the originality check. */
  async getQueue(): Promise<QueueItem[]> {
    requireAdmin()
    await wait(150, 300)
    const published = allPublished()
    const queue: QueueItem[] = [
      ...loadSubmissions().map((s) => ({
        kind: 'prompt' as const,
        submission: toSubmission(s),
        similar: published
          .map((prompt) => ({ prompt, similarity: similarity(s.body, prompt.body) }))
          .filter((m) => m.similarity >= 0.12)
          .sort((a, b) => b.similarity - a.similarity)
          .slice(0, 3),
      })),
      ...loadSkills().map((s) => ({ kind: 'skill' as const, submission: stripOwner(s) })),
    ]
    return queue
      .filter(({ submission }) => submission.status === 'pending')
      .sort((a, b) => Date.parse(a.submission.updatedAt) - Date.parse(b.submission.updatedAt))
  },

  /** POST /api/admin/prompts/:id/approve · /api/admin/skills/:id/approve */
  async approve(item: ItemRef): Promise<void> {
    requireAdmin()
    await wait(200, 400)
    decide(item, (stored) => {
      stored.status = 'published'
      stored.publishedAt = nowIso()
    })
  },

  /** POST /api/admin/prompts/:id/reject · /api/admin/skills/:id/reject */
  async reject(item: ItemRef, reason: string): Promise<void> {
    requireAdmin()
    await wait(200, 400)
    decide(item, (stored) => {
      stored.status = 'rejected'
      // Optional, as on the real backend.
      stored.rejectReason = reason.trim() || undefined
    })
  },

  /** POST /api/admin/prompts/:id/remove. The demo can only remove prompts shared in this browser. */
  async remove(id: string, reason: string): Promise<void> {
    requireAdmin()
    await wait(200, 400)
    const submissions = loadSubmissions()
    const stored = submissions.find((s) => s.id === id && s.status === 'published')
    if (!stored) throw new ApiError('The demo can only remove prompts you shared in this browser.', 409)
    stored.status = 'removed'
    stored.removedReason = reason
    stored.updatedAt = nowIso()
    saveSubmissions(submissions)
  },

  /** GET /api/admin/reports */
  async getReports(): Promise<ReportItem[]> {
    requireAdmin()
    await wait(100, 220)
    const reports = readJSON<Array<{ promptId: string; reason: string; note: string; at: string; id?: string }>>(KEYS.reports, [])
    const published = allPublished()
    return reports.flatMap((r, i) => {
      const prompt = published.find((p) => p.id === r.promptId)
      if (!prompt) return []
      return [
        {
          id: r.id ?? String(i),
          reason: r.reason,
          note: r.note,
          createdAt: r.at,
          openReportsOnPrompt: reports.filter((o) => o.promptId === r.promptId).length,
          prompt: {
            id: prompt.id,
            slug: prompt.slug,
            title: prompt.title,
            status: 'published' as const,
            author: { ...prompt.author, banned: readSet(KEYS.bans).has(prompt.author.handle) },
          },
        },
      ]
    })
  },

  /** POST /api/admin/reports/:id/resolve */
  async resolveReport(id: string, _action: 'dismiss' | 'actioned'): Promise<void> {
    requireAdmin()
    await wait(100, 220)
    const reports = readJSON<Array<{ id?: string }>>(KEYS.reports, [])
    writeJSON(
      KEYS.reports,
      reports.filter((r, i) => (r.id ?? String(i)) !== id),
    )
  },

  /** GET /api/admin/avatars */
  /** GET /api/admin/visitor-sources — the demo has no visitors to tell apart. */
  async getVisitorSources(): Promise<VisitorSourcesResponse> {
    requireAdmin()
    await wait(100, 220)
    const today = new Date(Date.now() + 5.5 * 3_600_000)
    const daily = Array.from({ length: 14 }, (_, i) => ({
      day: new Date(today.getTime() + (i - 13) * 86_400_000).toISOString().slice(0, 10),
      newVisitors: 0,
      returning: 0,
    }))
    return { today: daily[13]!.day, tracked: 0, bySource: [], returning: { allTime: 0, last7d: 0 }, daily }
  },

  async getAvatars(): Promise<AvatarItem[]> {
    requireAdmin()
    await wait(100, 220)
    const bans = readSet(KEYS.bans)
    return loadProfiles()
      .flatMap(({ handle, displayName, avatarUrl, avatarAt, joinedAt }) =>
        avatarUrl ? [{ handle, displayName, avatarUrl, changedAt: avatarAt ?? joinedAt, banned: bans.has(handle) }] : [],
      )
      .sort((a, b) => Date.parse(b.changedAt) - Date.parse(a.changedAt))
  },

  /** POST /api/admin/users/:handle/remove-avatar */
  async takeDownAvatar(handle: string): Promise<void> {
    requireAdmin()
    await wait(100, 220)
    if (!avatarOf(handle)) throw new ApiError('That creator has no picture.', 409)
    changeAvatar((p) => p.handle === handle, null)
  },

  /** POST /api/admin/users/:handle/ban · /unban (the demo only remembers it). */
  async setBan(handle: string, banned: boolean, _reason = ''): Promise<void> {
    requireAdmin()
    await wait(100, 220)
    const bans = readSet(KEYS.bans)
    if (banned) bans.add(handle)
    else bans.delete(handle)
    saveSet(KEYS.bans, bans)
  },

  /** GET /api/admin/choice?q= */
  async getCuration(query: string): Promise<CurationItem[]> {
    requireAdmin()
    await wait(100, 220)
    const q = query.trim().toLowerCase()
    return [...allPublished().map((p) => toCuration('prompt', p.title, p)), ...allSkills().map((s) => toCuration('skill', s.name, s))]
      .filter((item) => (q ? item.title.toLowerCase().includes(q) || item.id === query.trim() : item.adminChoice || item.credit))
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
  },

  /** GET /api/admin/prompts/:id/images · /api/admin/skills/:id/images */
  async getItemImages(item: ItemRef): Promise<PromptImage[]> {
    requireAdmin()
    await wait(100, 220)
    return imagesOf(item)
  },

  /** PUT /api/admin/prompts/:id/images · /api/admin/skills/:id/images */
  async setItemImages(item: ItemRef, images: DraftImage[], before: string[]): Promise<PromptImage[]> {
    requireAdmin()
    await wait(200, 400)
    if (images.length > LIMITS.images) throw new ApiError(`Up to ${LIMITS.images} images`, 400, 'validation')
    if (imagesOf(item).map(({ id }) => id).join() !== before.join()) {
      throw new ApiError('Its images were changed in the meantime. Have another look, then try again.', 409, 'conflict')
    }
    save(KEYS.images, { ...loadImages(), [item.id]: toImages(images) })
    return imagesOf(item)
  },

  /** PATCH /api/admin/prompts/:id · /api/admin/skills/:id */
  async curate({ id }: ItemRef, change: CurationChange): Promise<void> {
    requireAdmin()
    await wait(150, 300)
    const curation = loadCuration()
    writeJSON(KEYS.curation, { ...curation, [id]: { ...curation[id], ...change } })
  },

  /** POST /api/admin/skills/:id/remove */
  async removeSkill(id: string, _reason: string): Promise<void> {
    requireAdmin()
    await wait(200, 400)
    saveSet(KEYS.removedSkills, new Set([...readSet(KEYS.removedSkills), id]))
  },
}
