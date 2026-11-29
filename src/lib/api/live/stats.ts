/**
 * Likes, copies, uses and impressions come from one small file (data/stats/prompts.json) that the publisher rewrites
 * at most once a minute. Your own like or copy shows at once: it's kept as a pending change on top of the file until
 * the file catches up (or three minutes pass), so the count never jumps back.
 */
import { FILE_PATHS, type PromptStatsFile, type SkillStatsFile } from '@/contract'
import { readJSON, writeJSON } from '../../storage'
import type { PromptStats, Skill } from '../types'
import { readFile } from './http'

const PENDING_KEY = 'up:pending-stats'
const PENDING_MS = 3 * 60_000
const ZERO: PromptStats = { likes: 0, copies: 0, impressions: 0, used: 0 }

type Counter = 'likes' | 'copies'

interface Pending {
  /** The file's value when the change was made. */
  base: number
  delta: number
  at: number
}

type PendingMap = Record<string, Partial<Record<Counter, Pending>>>

let file: PromptStatsFile | null = null

function fileStats(id: string): PromptStats {
  const row = file?.prompts[id]
  if (!row) return { ...ZERO }
  // (A file from before impressions were counted has none.)
  const [likes, copies, used, impressions = 0] = row as [number, number, number, number?]
  return { likes, copies, impressions, used }
}

function readPending(): PendingMap {
  return readJSON<PendingMap>(PENDING_KEY, {})
}

/** Drops pending changes the file now includes, and old ones. */
function settle() {
  const pending = readPending()
  const now = Date.now()
  let changed = false
  for (const [id, counters] of Object.entries(pending)) {
    const current = fileStats(id)
    for (const counter of ['likes', 'copies'] as const) {
      const p = counters[counter]
      if (!p) continue
      const caughtUp = p.delta > 0 ? current[counter] >= p.base + p.delta : current[counter] <= p.base + p.delta
      if (caughtUp || now - p.at > PENDING_MS) {
        delete counters[counter]
        changed = true
      }
    }
    if (!counters.likes && !counters.copies) delete pending[id]
  }
  if (changed) writeJSON(PENDING_KEY, pending)
  return pending
}

/** Loads the counters file (shared by everything on the page for a few seconds). */
export async function loadStats(): Promise<void> {
  const next = await readFile<PromptStatsFile>(FILE_PATHS.promptStats, 15_000)
  if (next) file = next
  settle()
}

/* ---------------------------------------------------------------- skills */

let skillFile: SkillStatsFile | null = null

/** Skills have a counters file of their own, so that pages without skills needn't read it. */
export async function loadSkillStats(): Promise<void> {
  const next = await readFile<SkillStatsFile>(FILE_PATHS.skillStats, 15_000)
  if (next) skillFile = next
}

export function skillStatsFor(id: string): Skill['stats'] {
  const [used, impressions] = skillFile?.skills[id] ?? [0, 0]
  return { impressions, used }
}

/* ---------------------------------------------------------------- prompts */

/** The counters to show for a prompt: the file's numbers plus your own changes it doesn't include yet. */
export function statsFor(id: string): PromptStats {
  const stats = fileStats(id)
  const pending = readPending()[id]
  for (const counter of ['likes', 'copies'] as const) {
    const p = pending?.[counter]
    if (p) stats[counter] = Math.max(0, stats[counter] + p.delta)
  }
  return stats
}

/** Records your like, unlike or copy until the counters file includes it. */
export function addPending(id: string, counter: Counter, delta: number): PromptStats {
  const pending = settle()
  const entry = (pending[id] ??= {})
  const existing = entry[counter]
  const total = (existing?.delta ?? 0) + delta
  if (total === 0) delete entry[counter]
  else entry[counter] = { base: existing?.base ?? fileStats(id)[counter], delta: total, at: Date.now() }
  if (!entry.likes && !entry.copies) delete pending[id]
  writeJSON(PENDING_KEY, pending)
  return statsFor(id)
}
