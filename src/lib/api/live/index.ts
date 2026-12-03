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
  type ItemImagesResponse,
  type MySkillsResponse,
  type PresignedPost,
  type PromptDetail,
  type PromptFile,
  type PublicImage,
  type QueueResponse,
  type ReportsResponse,
  type SearchIndexFile,
  type SiteStatsFile,
  type SkillCard,
  type SkillDetail as ServerSkillDetail,
  type SkillFile,
  type SkillSubmission as ServerSkillSubmission,
  type SkillsFile,
  type Submission as ServerSubmission,
  type TrendingFile,
  type UploadSlotResponse,
  type VisitorSourcesResponse,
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
  type DraftImage,
  type FeedPage,
  type FeedScope,
  type ImageFiles,
  type ItemRef,
  type MeResult,
  type ProfileInput,
  type Prompt,
  type PromptDraft,
  type PromptImage,
  type PromptStats,
  type QueueItem,
  type RankedPrompt,
  type ReportItem,
  type SearchIndex,
  type SiteStats,
  type Skill,
  type SkillDetail,
  type SkillDraft,
  type SkillSubmission,
  type SortKey,
  type Submission,
  type TrendWindow,
} from '../types'
import { freshestTotals, summarize } from '../../creator'
import { isDeleted, withoutDeleted } from '../../deleted'
import { beacon, call, forgetFiles, readFile } from './http'
import { addPending, loadSkillStats, loadStats, skillStatsFor, statsFor } from './stats'

/* ---------------------------------------------------------------- mapping */

const toImage = ({ id, url, thumbUrl, width, height, role, alt }: PublicImage): PromptImage => ({
  id,
  url,
  thumbUrl,
  width,
  height,
  role,
  alt,
})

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
    images: card.images.map(toImage),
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
    images: s.images.map(toImage),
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

function toSkillSubmission(s: ServerSkillSubmission): SkillSubmission {
  return {
    ...s,
    publishedAt: s.publishedAt ?? s.updatedAt,
    rejectReason: s.rejectReason ?? undefined,
    removedReason: s.removedReason ?? undefined,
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

/** Where an upload's forms come from: a creator's own, or the admin's for something that is published. */
type UploadPath = '/uploads' | '/admin/uploads'

async function uploadImage(path: UploadPath, files: ImageFiles): Promise<string> {
  const slot = await call<UploadSlotResponse>('POST', path, { auth: true, body: { contentType: files.contentType } })
  await Promise.all([postFile(slot.full, files.full), postFile(slot.thumb, files.thumb)])
  return slot.uploadId
}

/**
 * What has been uploaded already. A form that is sent again (the server had something to say about another field) doesn't
 * send its images again: each would count towards the upload limit.
 */
const uploaded = new WeakMap<ImageFiles, Promise<string>>()

function uploadOnce(path: UploadPath, files: ImageFiles): Promise<string> {
  let upload = uploaded.get(files)
  if (!upload) {
    upload = uploadImage(path, files)
    uploaded.set(files, upload)
    upload.catch(() => uploaded.delete(files))
  }
  return upload
}

/** Uploads the new ones, and sends all of them with `send`, in their order. */
async function withImages<T>(
  path: UploadPath,
  images: DraftImage[],
  send: (images: Array<{ uploadId?: string; imageId?: string; role: string; alt: string }>) => Promise<T>,
): Promise<T> {
  const given = images.filter((image) => image.serverId || image.files)
  const request = await Promise.all(
    given.map(async ({ serverId, files, role, alt }) =>
      serverId ? { imageId: serverId, role, alt } : { uploadId: await uploadOnce(path, files!), role, alt },
    ),
  )
  try {
    return await send(request)
  } catch (error) {
    // The server didn't like one of them: whatever it was, it isn't tried a second time.
    if (error instanceof ApiError && error.fields?.images) for (const { files } of given) if (files) uploaded.delete(files)
    throw error
  }
}

function toRequest(draft: PromptDraft, images: object[]) {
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
    const items = withoutDeleted(feed.items)
    return {
      items: items.map(toPrompt),
      nextPage: feed.page < feed.pages ? feed.page + 1 : null,
      total: feed.total - (feed.items.length - items.length),
      generatedAt: feed.generatedAt,
    }
  },

  /** CDN: data/trending/<window>.json */
  async getTrending(window: TrendWindow): Promise<RankedPrompt[]> {
    const [file] = await Promise.all([readFile<TrendingFile>(FILE_PATHS.trending(window)), loadStats()])
    return withoutDeleted(file?.items ?? []).map((card) => ({ ...toPrompt(card), rank: card.rank }))
  },

  /** CDN: data/p/<id>.json */
  async getPrompt(id: string): Promise<Prompt> {
    const [file] = await Promise.all([readFile<PromptFile>(FILE_PATHS.prompt(id)), loadStats()])
    if (!file || isDeleted(id)) throw notFound('prompt')
    return toPrompt(file.prompt)
  },

  /** The "More like this" part of data/p/<id>.json (the same request as the prompt). */
  async getRelated(id: string): Promise<Prompt[]> {
    const [file] = await Promise.all([readFile<PromptFile>(FILE_PATHS.prompt(id)), loadStats()])
    return withoutDeleted(file?.related ?? []).map(toPrompt)
  },

  /** CDN: data/search/index.json */
  async getSearchIndex(): Promise<SearchIndex> {
    const [file] = await Promise.all([readFile<SearchIndexFile>(FILE_PATHS.searchIndex, 60_000), loadStats()])
    return { items: withoutDeleted(file?.items ?? []).map(toPrompt), generatedAt: file?.generatedAt ?? new Date().toISOString() }
  },

  /** CDN: data/skills/index.json */
  async getSkills(): Promise<Skill[]> {
    const [file] = await Promise.all([readFile<SkillsFile>(FILE_PATHS.skills), loadSkillStats()])
    return withoutDeleted(file?.items ?? []).map(toSkill)
  },

  /** CDN: data/skills/<id>.json */
  async getSkill(id: string): Promise<SkillDetail> {
    const [file] = await Promise.all([readFile<SkillFile>(FILE_PATHS.skill(id)), loadSkillStats()])
    if (!file || isDeleted(id)) throw notFound('skill')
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
  async heartbeat({ temporary, seen, used, source }: CheckIn): Promise<SiteStats> {
    const body = { seen, used, temporary: temporary || undefined, source }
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
    const prompts = withoutDeleted(file.prompts).map(toPrompt)
    const cards = summarize(prompts)
    return {
      profile: file.profile,
      prompts,
      skills: withoutDeleted(file.skills ?? []).map(toSkill),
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
    return withImages('/uploads', draft.images, async (images) =>
      toSubmission(await call<ServerSubmission>('POST', '/prompts', { auth: true, body: toRequest(draft, images) })),
    )
  },

  async updateSubmission(id: string, draft: PromptDraft): Promise<Submission> {
    return withImages('/uploads', draft.images, async (images) =>
      toSubmission(await call<ServerSubmission>('PATCH', `/prompts/${id}`, { auth: true, body: toRequest(draft, images) })),
    )
  },

  async getMySubmissions(): Promise<Submission[]> {
    const { items } = await call<{ items: ServerSubmission[] }>('GET', '/me/prompts', { auth: true })
    return items.map(toSubmission)
  },

  async submitSkill(draft: SkillDraft): Promise<SkillSubmission> {
    return withImages('/uploads', draft.images, async (images) =>
      toSkillSubmission(await call<ServerSkillSubmission>('POST', '/skills', { auth: true, body: { ...draft, images } })),
    )
  },

  async updateSkillSubmission(id: string, draft: SkillDraft): Promise<SkillSubmission> {
    return withImages('/uploads', draft.images, async (images) =>
      toSkillSubmission(await call<ServerSkillSubmission>('PATCH', `/skills/${id}`, { auth: true, body: { ...draft, images } })),
    )
  },

  async getMySkills(): Promise<SkillSubmission[]> {
    const { items } = await call<MySkillsResponse>('GET', '/me/skills', { auth: true })
    return items.map(toSkillSubmission)
  },

  /** DELETE /api/prompts/:id or /api/skills/:id. The server checks whose it is. */
  async deleteItem({ kind, id }: ItemRef): Promise<void> {
    await call('DELETE', `/${kind}s/${id}`, { auth: true })
    forgetFiles()
  },

  /* ---- admin ---- */

  async getQueue(): Promise<QueueItem[]> {
    const { items, skills } = await call<QueueResponse>('GET', '/admin/queue', { auth: true })
    await loadStats()
    const queue: QueueItem[] = [
      ...items.map((item) => ({
        kind: 'prompt' as const,
        submission: toSubmission(item.submission),
        similar: item.similar.map((m) => ({ prompt: toPrompt(m.prompt), similarity: m.similarity })),
        author: item.author,
      })),
      // (A backend from before skills could be shared has none.)
      ...(skills ?? []).map((item) => ({ kind: 'skill' as const, submission: toSkillSubmission(item.submission), author: item.author })),
    ]
    return queue.sort((a, b) => Date.parse(a.submission.updatedAt) - Date.parse(b.submission.updatedAt))
  },

  /** POST /api/admin/prompts/:id/approve or /api/admin/skills/:id/approve */
  async approve({ kind, id }: ItemRef): Promise<void> {
    await call('POST', `/admin/${kind}s/${id}/approve`, { auth: true })
    forgetFiles()
  },

  async reject({ kind, id }: ItemRef, reason: string): Promise<void> {
    await call('POST', `/admin/${kind}s/${id}/reject`, { auth: true, body: { reason } })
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

  /** GET /api/admin/visitor-sources */
  async getVisitorSources(): Promise<VisitorSourcesResponse> {
    return call<VisitorSourcesResponse>('GET', '/admin/visitor-sources', { auth: true })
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
  async curate({ kind, id }: ItemRef, change: CurationChange): Promise<void> {
    await call('PATCH', `/admin/${kind}s/${id}`, { auth: true, body: change })
    forgetFiles()
  },

  /** GET /api/admin/prompts/:id/images or /api/admin/skills/:id/images */
  async getItemImages({ kind, id }: ItemRef): Promise<PromptImage[]> {
    return (await call<ItemImagesResponse>('GET', `/admin/${kind}s/${id}/images`, { auth: true })).images.map(toImage)
  },

  /** PUT to the same: what is new is uploaded first, through forms of the admin's own. */
  async setItemImages({ kind, id }: ItemRef, images: DraftImage[], before: string[]): Promise<PromptImage[]> {
    const now = await withImages('/admin/uploads', images, (request) =>
      call<ItemImagesResponse>('PUT', `/admin/${kind}s/${id}/images`, { auth: true, body: { images: request, before } }),
    )
    forgetFiles()
    return now.images.map(toImage)
  },

  async removeSkill(id: string, reason: string): Promise<void> {
    await call('POST', `/admin/skills/${id}/remove`, { auth: true, body: { reason } })
    forgetFiles()
  },
}
