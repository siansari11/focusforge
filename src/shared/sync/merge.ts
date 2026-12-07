/**
 * Merge two copies of the workspace (this device + the cloud file).
 *
 * Rules – deterministic, so every device converges on the same result:
 *  - Tasks, projects, tags: per item, the newest `updatedAt` wins. Exact ties
 *    are broken by comparing the serialised item, never by "local vs remote".
 *  - Deletions: an item is removed if a tombstone is at least as new as its
 *    last edit. Tombstones older than {@link TOMBSTONE_TTL_DAYS} are pruned.
 *  - Focus sessions: append-only, union by id.
 *  - Settings: the newer `settingsUpdatedAt` wins, except device-local ones
 *    (widget position, shortcuts …) which always stay as they are on this device.
 *  - References are repaired afterwards (deleted project → Inbox, deleted
 *    parent → sub-task removed, deleted tag → detached).
 */
import { DEVICE_LOCAL_SETTINGS, type AppData, type ID, type Settings, type Tombstone } from '../types'

export const TOMBSTONE_TTL_DAYS = 120

interface Versioned {
  id: ID
  updatedAt: string
}

function newer<T extends Versioned>(a: T, b: T): T {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt ? a : b
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b
}

function mergeEntities<T extends Versioned>(local: T[], remote: T[], dead: Map<ID, string>): T[] {
  const byId = new Map<ID, T>()
  for (const item of [...local, ...remote]) {
    const prev = byId.get(item.id)
    byId.set(item.id, prev ? newer(prev, item) : item)
  }
  return [...byId.values()].filter((e) => {
    const deletedAt = dead.get(e.id)
    return deletedAt === undefined || deletedAt < e.updatedAt
  })
}

function mergeTombstones(a: Tombstone[], b: Tombstone[], now: Date): Tombstone[] {
  const cutoff = new Date(now.getTime() - TOMBSTONE_TTL_DAYS * 86_400_000).toISOString()
  const byId = new Map<ID, Tombstone>()
  for (const t of [...a, ...b]) {
    const prev = byId.get(t.id)
    if (!prev || t.deletedAt > prev.deletedAt) byId.set(t.id, t)
  }
  return [...byId.values()].filter((t) => t.deletedAt >= cutoff)
}

export function mergeData(local: AppData, remote: AppData, now: Date = new Date()): AppData {
  const tombstones = mergeTombstones(local.tombstones, remote.tombstones, now)
  const dead = new Map(tombstones.map((t) => [t.id, t.deletedAt]))

  const projects = mergeEntities(local.projects, remote.projects, dead)
  const tags = mergeEntities(local.tags, remote.tags, dead)
  const topics = mergeEntities(local.topics ?? [], remote.topics ?? [], dead)
  let tasks = mergeEntities(local.tasks, remote.tasks, dead)

  // Repair references.
  const projectIds = new Set(projects.map((p) => p.id))
  const tagIds = new Set(tags.map((t) => t.id))
  const topicIds = new Set(topics.map((t) => t.id))
  let ids = new Set(tasks.map((t) => t.id))
  // Sub-tasks whose parent is gone go with it (repeat for nested levels).
  for (let changed = true; changed; ) {
    const before = tasks.length
    tasks = tasks.filter((t) => t.parentId === null || ids.has(t.parentId))
    changed = tasks.length !== before
    ids = new Set(tasks.map((t) => t.id))
  }
  tasks = tasks.map((t) => {
    const projectId = t.projectId && !projectIds.has(t.projectId) ? null : t.projectId
    const cleanTags = t.tagIds.filter((id) => tagIds.has(id))
    const topicId = t.topicId && !topicIds.has(t.topicId) ? null : t.topicId
    return projectId === t.projectId && cleanTags.length === t.tagIds.length && topicId === t.topicId ? t : { ...t, projectId, tagIds: cleanTags, topicId }
  })

  const sessionsById = new Map([...remote.sessions, ...local.sessions].map((s) => [s.id, s]))
  const sessions = [...sessionsById.values()].sort((a, b) => a.startedAt.localeCompare(b.startedAt))

  const remoteSettingsWin = remote.settingsUpdatedAt > local.settingsUpdatedAt
  const settings: Settings = remoteSettingsWin ? { ...remote.settings } : { ...local.settings }
  for (const key of DEVICE_LOCAL_SETTINGS) (settings as unknown as Record<string, unknown>)[key] = local.settings[key]

  return {
    schemaVersion: Math.max(local.schemaVersion, remote.schemaVersion),
    tasks,
    projects,
    tags,
    topics,
    sessions,
    settings,
    settingsUpdatedAt: remoteSettingsWin ? remote.settingsUpdatedAt : local.settingsUpdatedAt,
    tombstones
  }
}

/**
 * Cheap structural fingerprint of everything that syncs – used to decide
 * whether a merge actually changed anything (device-local settings excluded).
 */
export function syncFingerprint(data: AppData): string {
  const settings = { ...data.settings } as Record<string, unknown>
  for (const key of DEVICE_LOCAL_SETTINGS) delete settings[key]
  const byId = <T extends { id: string }>(xs: T[]): T[] => [...xs].sort((a, b) => a.id.localeCompare(b.id))
  return JSON.stringify([
    byId(data.tasks),
    byId(data.projects),
    byId(data.tags),
    byId(data.topics ?? []),
    data.sessions.length,
    data.sessions.at(-1)?.id ?? '',
    settings,
    data.settingsUpdatedAt,
    byId(data.tombstones)
  ])
}
