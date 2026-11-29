/**
 * The real backend. Reads are files the publisher writes (served by the CDN); writes go to /api.
 * Same methods as the demo (../mock/server.ts), so the pages don't know which one they use.
 */
import {
  type AvatarSlotResponse,
  type AvatarsResponse,
  type Card,
  type CreatorFile,
  type CurationResponse,
  FILE_PATHS,
  type FeedFile,
  type PresignedPost,
  type PromptDetail,
  type PromptFile,
  type QueueResponse,
  type ReportsResponse,
  type SearchIndexFile,
  type SiteStatsFile,
  type SkillCard,
  type SkillDetail as ServerSkillDetail,
  type SkillFile,
  type SkillsFile,
  type Submission as ServerSubmission,
  type TrendingFile,
  type UploadSlotResponse,
} from '@/contract'
import {
  ApiError,
  type AvatarImage,
  type AvatarItem,
  type CheckIn,
  type CreatorPage,
  type CreatorProfile,
  type CurationChange,
  type CurationItem,
  type FeedPage,
  type FeedScope,
  type ItemKind,
  type MeResult,
  type ProfileInput,
  type Prompt,
  type PromptDraft,
  type PromptStats,
  type QueueItem,
  type RankedPrompt,
  type ReportItem,
  type SearchIndex,
  type SiteStats,
  type Skill,
  type SkillDetail,
  type SortKey,
  type Submission,
  type TrendWindow,
} from '../types'
import { freshestTotals, summarize } from '../../creator'
import { beacon, call, forgetFiles, readFile } from './http'
import { addPending, loadSkillStats, loadStats, skillStatsFor, statsFor } from './stats'

/* ---------------------------------------------------------------- mapping */

function toPrompt(card: Card | PromptDetail): Prompt {
  const detail = card as Partial<PromptDetail>
  return {
    id: card.id,
    slug: card.slug,
    title: card.title,
    type: card.type,
    whatItDoes: card.whatItDoes,
    body: card.body,
    variables: card.variables,
    tools: card.tools,
    tags: card.tags,
    images: card.images.map((i) => ({
      id: i.id,
      url: i.url,
      thumbUrl: i.thumbUrl,
      width: i.width,
      height: i.height,
      role: i.role,
      alt: i.alt,
    })),
    sampleOutput: card.sampleOutput,
    tips: detail.tips,
    settings: detail.settings,
    videoUrl: detail.videoUrl,
    author: card.author,
    credit: card.credit,
    adminChoice: card.adminChoice,
    publishedAt: card.publishedAt,
    stats: statsFor(card.id),
  }
}

function toSkill(card: SkillCard): Skill {
  return { ...card, stats: skillStatsFor(card.id) }
}

function toSubmission(s: ServerSubmission): Submission {
  return {
    id: s.id,
    slug: s.slug,
    title: s.title,
    type: s.type,
    whatItDoes: s.whatItDoes,
    body: s.body,
    variables: s.variables,
    tools: s.tools,
    tags: s.tags,
    images: s.images.map((i) => ({
      id: i.id,
      url: i.url,
      thumbUrl: i.thumbUrl,
      width: i.width,
      height: i.height,
      role: i.role,
      alt: i.alt,
    })),
    sampleOutput: s.sampleOutput,
    tips: s.tips,
    settings: s.settings,
    videoUrl: s.videoUrl,
    author: s.author,
    credit: s.credit,
    adminChoice: s.adminChoice,
    publishedAt: s.publishedAt ?? s.updatedAt,
    stats: s.stats,
    status: s.status,
    rejectReason: s.rejectReason ?? undefined,
    removedReason: s.removedReason ?? undefined,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  }
}

const notFound = (what: string) => new ApiError(`That ${what} was not found.`, 404, 'not_found')

/* ---------------------------------------------------------------- images */

/** Sends one file through a signed upload form (S3 in AWS, the dev server locally). */
async function postFile(target: PresignedPost, file: Blob) {
  const form = new FormData()
  for (const [key, value] of Object.entries(target.fields)) form.append(key, value)
  form.append('file', file)
  let response: Response
  try {
    response = await fetch(target.url, { method: 'POST', body: form })
  } catch {
    throw new ApiError("An image didn't upload. Check your connection and try again.", 0, 'network')
  }
  if (!response.ok) throw new ApiError("An image didn't upload. Remove it, add it again and retry.", response.status)
}

async function uploadImage(files: { full: Blob; thumb: Blob; contentType: string }): Promise<string> {
  const slot = await call<UploadSlotResponse>('POST', '/uploads', { auth: true, body: { contentType: files.contentType } })
  await Promise.all([postFile(slot.full, files.full), postFile(slot.thumb, files.thumb)])
  return slot.uploadId
}

async function toRequest(draft: PromptDraft) {
  const images: Array<{ uploadId?: string; imageId?: string; role: string; alt: string }> = []
  for (const image of draft.images) {
    if (image.serverId) images.push({ imageId: image.serverId, role: image.role, alt: image.alt })
    else if (image.files) images.push({ uploadId: await uploadImage(image.files), role: image.role, alt: image.alt })
  }
  return {
    title: draft.title,
    body: draft.body,
    type: draft.type,
    whatItDoes: draft.whatItDoes,
    tools: draft.tools,
    tags: draft.tags,
    images,
    videoUrl: draft.videoUrl,
    sampleOutput: draft.sampleOutput,
    tips: draft.tips,
    settings: draft.settings,
  }
}

/* ---------------------------------------------------------------- the API */

export const liveApi = {
  /** CDN: data/feed/<sort>/<type>/<page>.json */
  async getFeed({ sort, type, page }: { sort: SortKey; type: FeedScope; page: number }): Promise<FeedPage> {
    const [feed] = await Promise.all([readFile<FeedFile>(FILE_PATHS.feed(sort, type, page)), loadStats()])
    if (!feed) return { items: [], nextPage: null, total: 0, generatedAt: new Date().toISOString() }
    return {
      items: feed.items.map(toPrompt),
      nextPage: feed.page < feed.pages ? feed.page + 1 : null,
      total: feed.total,
      generatedAt: feed.generatedAt,
    }
  },

  /** CDN: data/trending/<window>.json */
  async getTrending(window: TrendWindow): Promise<RankedPrompt[]> {
    const [file] = await Promise.all([readFile<TrendingFile>(FILE_PATHS.trending(window)), loadStats()])
    return (file?.items ?? []).map((card) => ({ ...toPrompt(card), rank: card.rank }))
  },

  /** CDN: data/p/<id>.json */
  async getPrompt(id: string): Promise<Prompt> {
    const [file] = await Promise.all([readFile<PromptFile>(FILE_PATHS.prompt(id)), loadStats()])
    if (!file) throw notFound('prompt')
    return toPrompt(file.prompt)
  },

  /** The "More like this" part of data/p/<id>.json (the same request as the prompt). */
  async getRelated(id: string): Promise<Prompt[]> {
    const [file] = await Promise.all([readFile<PromptFile>(FILE_PATHS.prompt(id)), loadStats()])
    return (file?.related ?? []).map(toPrompt)
  },

  /** CDN: data/search/index.json */
  async getSearchIndex(): Promise<SearchIndex> {
    const [file] = await Promise.all([readFile<SearchIndexFile>(FILE_PATHS.searchIndex, 60_000), loadStats()])
    return { items: (file?.items ?? []).map(toPrompt), generatedAt: file?.generatedAt ?? new Date().toISOString() }
  },

  /** CDN: data/skills/index.json */
  async getSkills(): Promise<Skill[]> {
    const [file] = await Promise.all([readFile<SkillsFile>(FILE_PATHS.skills), loadSkillStats()])
    return (file?.items ?? []).map(toSkill)
  },

  /** CDN: data/skills/<id>.json */
  async getSkill(id: string): Promise<SkillDetail> {
    const [file] = await Promise.all([readFile<SkillFile>(FILE_PATHS.skill(id)), loadSkillStats()])
    if (!file) throw notFound('skill')
    const skill: ServerSkillDetail = file.skill
    return { ...skill, stats: skillStatsFor(skill.id) }
  },

  /** CDN: data/stats/site.json */
  async getSiteStats(): Promise<SiteStats> {
    const file = await readFile<SiteStatsFile>(FILE_PATHS.siteStats, 20_000)
    return { visitors: file?.visitors ?? 0, live: Math.max(1, file?.live ?? 1), generatedAt: file?.generatedAt ?? new Date().toISOString() }
  },

  /**
   * POST /api/presence: registers this browser, reports what it saw and used, returns the counters and the pace. The
   * reply also sets the cookie that backs up the browser's ID (src/lib/visitor.ts).
   */
  async heartbeat({ temporary, seen, used }: CheckIn): Promise<SiteStats> {
    const body = { seen, used, temporary: temporary || undefined }
    const reply = await call<{ visitors: number; live: number; next: number }>('POST', '/presence', { body })
    return { ...reply, generatedAt: new Date().toISOString() }
  },

  /** POST /api/presence (leaving): the same report from a page that is hidden or closing. */
  async leave({ visitorId, temporary, seen, used }: CheckIn): Promise<boolean> {
    return beacon('/presence', { visitorId, seen, used, temporary: temporary || undefined, leaving: true })
  },

  /** PUT /api/prompts/:id/like: one like per browser. */
  async like(id: string, _visitorId: string): Promise<PromptStats> {
    await call('PUT', `/prompts/${id}/like`)
    await loadStats()
    return addPending(id, 'likes', 1)
  },

  /** DELETE /api/prompts/:id/like */
  async unlike(id: string, _visitorId: string): Promise<PromptStats> {
    await call('DELETE', `/prompts/${id}/like`)
    await loadStats()
    return addPending(id, 'likes', -1)
  },

  /** POST /api/prompts/:id/copy: counted once per browser per day. */
  async recordCopy(id: string, _visitorId: string): Promise<PromptStats> {
    const { counted } = await call<{ counted: boolean }>('POST', `/prompts/${id}/copy`)
    await loadStats()
    return counted ? addPending(id, 'copies', 1) : statsFor(id)
  },

  /** POST /api/reports */
  async report(input: { promptId: string; reason: string; note: string; visitorId: string }): Promise<void> {
    await call('POST', '/reports', { body: { promptId: input.promptId, reason: input.reason, note: input.note } })
  },

  /** CDN: data/u/<handle>.json */
  async getCreator(handle: string): Promise<CreatorPage> {
    const [file] = await Promise.all([readFile<CreatorFile>(FILE_PATHS.creator(handle.toLowerCase())), loadStats()])
    if (!file) throw notFound('creator')
    if (file.skills?.length) await loadSkillStats()
    const prompts = file.prompts.map(toPrompt)
    const cards = summarize(prompts)
    return {
      profile: file.profile,
      prompts,
      skills: (file.skills ?? []).map(toSkill),
      // (A file from before passes existed has none of these.)
      totals: freshestTotals(file.totals ?? cards.totals, cards.totals),
      makes: file.makes ?? cards.makes,
      badges: file.badges ?? cards.badges,
    }
  },

  /* ---- signed in ---- */

  getMe: () => call<MeResult>('GET', '/me', { auth: true }),

  checkHandle: (handle: string) =>
    call<{ handle: string; available: boolean }>('GET', `/handles/${encodeURIComponent(handle)}`, { auth: true }),

  createProfile: (input: ProfileInput) => call<CreatorProfile>('POST', '/me', { auth: true, body: input }),

  updateProfile: (input: ProfileInput) => call<CreatorProfile>('PATCH', '/me', { auth: true, body: input }),

  /** POST /api/me/avatar (a signed form), the file straight to storage, PUT /api/me/avatar (checked and put to use). */
  async setAvatar({ blob, contentType }: AvatarImage): Promise<CreatorProfile> {
    const body = { contentType }
    const slot = await call<AvatarSlotResponse>('POST', '/me/avatar', { auth: true, body })
    await postFile(slot.upload, blob)
    const profile = await call<CreatorProfile>('PUT', '/me/avatar', { auth: true, body })
    forgetFiles()
    return profile
  },

  async removeAvatar(): Promise<CreatorProfile> {
    const profile = await call<CreatorProfile>('DELETE', '/me/avatar', { auth: true })
    forgetFiles()
    return profile
  },

  async submitPrompt(draft: PromptDraft): Promise<Submission> {
    const body = await toRequest(draft)
    return toSubmission(await call<ServerSubmission>('POST', '/prompts', { auth: true, body }))
  },

  async updateSubmission(id: string, draft: PromptDraft): Promise<Submission> {
    const body = await toRequest(draft)
    return toSubmission(await call<ServerSubmission>('PATCH', `/prompts/${id}`, { auth: true, body }))
  },

  async deleteSubmission(id: string): Promise<void> {
    await call('DELETE', `/prompts/${id}`, { auth: true })
    forgetFiles()
  },

  async getMySubmissions(): Promise<Submission[]> {
    const { items } = await call<{ items: ServerSubmission[] }>('GET', '/me/prompts', { auth: true })
    return items.map(toSubmission)
  },

  /* ---- admin ---- */

  async getQueue(): Promise<QueueItem[]> {
    const { items } = await call<QueueResponse>('GET', '/admin/queue', { auth: true })
    await loadStats()
    return items.map((item) => ({
      submission: toSubmission(item.submission),
      similar: item.similar.map((m) => ({ prompt: toPrompt(m.prompt), similarity: m.similarity })),
      author: item.author,
    }))
  },

  async approve(id: string): Promise<void> {
    await call('POST', `/admin/prompts/${id}/approve`, { auth: true })
    forgetFiles()
  },

  async reject(id: string, reason: string): Promise<void> {
    await call('POST', `/admin/prompts/${id}/reject`, { auth: true, body: { reason } })
  },

  async remove(id: string, reason: string): Promise<void> {
    await call('POST', `/admin/prompts/${id}/remove`, { auth: true, body: { reason } })
    forgetFiles()
  },

  async getReports(): Promise<ReportItem[]> {
    return (await call<ReportsResponse>('GET', '/admin/reports', { auth: true })).items
  },

  async resolveReport(id: string, action: 'dismiss' | 'actioned'): Promise<void> {
    await call('POST', `/admin/reports/${id}/resolve`, { auth: true, body: { action } })
  },

  async getAvatars(): Promise<AvatarItem[]> {
    return (await call<AvatarsResponse>('GET', '/admin/avatars', { auth: true })).items
  },

  async takeDownAvatar(handle: string): Promise<void> {
    await call('POST', `/admin/users/${encodeURIComponent(handle)}/remove-avatar`, { auth: true })
    forgetFiles()
  },

  async setBan(handle: string, banned: boolean, reason = ''): Promise<void> {
    await call('POST', `/admin/users/${encodeURIComponent(handle)}/${banned ? 'ban' : 'unban'}`, {
      auth: true,
      body: banned ? { reason } : undefined,
    })
  },

  async getCuration(query: string): Promise<CurationItem[]> {
    const search = query ? `?q=${encodeURIComponent(query)}` : ''
    return (await call<CurationResponse>('GET', `/admin/choice${search}`, { auth: true })).items
  },

  /** PATCH /api/admin/prompts/:id or /api/admin/skills/:id */
  async curate({ kind, id }: { kind: ItemKind; id: string }, change: CurationChange): Promise<void> {
    await call('PATCH', `/admin/${kind}s/${id}`, { auth: true, body: change })
    forgetFiles()
  },

  async removeSkill(id: string, reason: string): Promise<void> {
    await call('POST', `/admin/skills/${id}/remove`, { auth: true, body: { reason } })
    forgetFiles()
  },
}
