/**
 * Schema migrations for persisted data.
 *
 * To evolve the schema:
 *  1. bump `SCHEMA_VERSION` in `defaults.ts`
 *  2. add a step to `STEPS` keyed by the version it upgrades *from*
 *  3. add a test in `tests/migrations.test.ts`
 *
 * `migrate()` is also the import path for backups, so it must tolerate partial
 * or slightly malformed input and always return a complete `AppData`.
 */
import { DEFAULT_SETTINGS, EPOCH, SCHEMA_VERSION, emptyData, makeProject, makeTag, makeTopic, makeTask } from './defaults'
import type { AppData, Task } from './types'

type Raw = Record<string, unknown>
type Step = (data: Raw) => Raw

const STEPS: Record<number, Step> = {
  // 0 → 1: pre-release files had no schemaVersion; nothing to transform.
  0: (d) => ({ ...d, schemaVersion: 1 }),
  // 1 → 2: sync support. Projects/tags gain `updatedAt` (filled by normalize
  // from createdAt / epoch), data gains `tombstones` and `settingsUpdatedAt`.
  1: (d) => ({ ...d, tombstones: [], settingsUpdatedAt: EPOCH })
}

export function migrate(input: unknown): AppData {
  if (!input || typeof input !== 'object') return emptyData()
  let raw = { ...(input as Raw) }
  let version = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 0
  while (version < SCHEMA_VERSION) {
    const step = STEPS[version]
    if (step) raw = step(raw)
    version += 1
    raw.schemaVersion = version
  }
  return topicTasksToTopics(normalize(raw))
}

/** Fill defaults for missing fields so older/partial files load safely. */
function normalize(raw: Raw): AppData {
  const now = new Date().toISOString()
  const arr = (v: unknown): Raw[] => (Array.isArray(v) ? (v as Raw[]).filter((x) => x && typeof x === 'object') : [])
  const settingsRaw = (raw.settings ?? {}) as Raw
  return {
    schemaVersion: SCHEMA_VERSION,
    tasks: arr(raw.tasks)
      .filter((t) => typeof t.id === 'string')
      .map((t) => makeTask({ ...(t as object), id: String(t.id), title: String(t.title ?? '') }, String(t.createdAt ?? now))),
    projects: arr(raw.projects)
      .filter((p) => typeof p.id === 'string')
      .map((p) => makeProject({ ...(p as object), id: String(p.id), name: String(p.name ?? 'Project') }, String(p.createdAt ?? now))),
    tags: arr(raw.tags)
      .filter((t) => typeof t.id === 'string')
      .map((t) => makeTag({ ...(t as object), id: String(t.id), name: String(t.name ?? 'tag') })),
    topics: arr(raw.topics)
      .filter((t) => typeof t.id === 'string')
      .map((t) => makeTopic({ ...(t as object), id: String(t.id), name: String(t.name ?? 'Topic') })),
    sessions: arr(raw.sessions).filter((s) => typeof s.id === 'string') as unknown as AppData['sessions'],
    tombstones: arr(raw.tombstones)
      .filter((t) => typeof t.id === 'string' && typeof t.deletedAt === 'string')
      .map((t) => ({ id: String(t.id), deletedAt: String(t.deletedAt) })),
    settingsUpdatedAt: typeof raw.settingsUpdatedAt === 'string' ? raw.settingsUpdatedAt : EPOCH,
    settings: {
      ...DEFAULT_SETTINGS,
      ...(settingsRaw as object),
      widget: { ...DEFAULT_SETTINGS.widget, ...((settingsRaw.widget as object) ?? {}) },
      shortcuts: { ...DEFAULT_SETTINGS.shortcuts, ...((settingsRaw.shortcuts as object) ?? {}) }
    }
  }
}

/**
 * Topics used to be tasks with `isTopic: true`. They are now labels like tags.
 * Each old topic task becomes a Topic with the same id (so existing `topicId`
 * links keep working); its direct sub-tasks move to the top level and keep the
 * topic; the old task itself is removed. Runs on every load and on synced data,
 * so all devices convert the same way. Safe to run again.
 */
function topicTasksToTopics(data: AppData): AppData {
  const old = data.tasks.filter((t) => (t as Task & { isTopic?: boolean }).isTopic)
  if (old.length === 0) return stripIsTopic(data)
  const known = new Set(data.topics.map((t) => t.id))
  const projectColor = new Map(data.projects.map((p) => [p.id, p.colorIndex]))
  const topics = [
    ...data.topics,
    ...old
      .filter((t) => !known.has(t.id))
      .map((t, i) => makeTopic({ id: t.id, name: t.title || 'Topic', colorIndex: (t.projectId ? projectColor.get(t.projectId) : undefined) ?? i, order: t.order, updatedAt: t.updatedAt }))
  ]
  const oldIds = new Set(old.map((t) => t.id))
  const tasks = data.tasks
    .filter((t) => !oldIds.has(t.id))
    .map((t) => (t.parentId && oldIds.has(t.parentId) ? { ...t, parentId: null, topicId: t.topicId ?? t.parentId } : t))
  return stripIsTopic({ ...data, topics, tasks })
}

function stripIsTopic(data: AppData): AppData {
  if (!data.tasks.some((t) => 'isTopic' in t)) return data
  return { ...data, tasks: data.tasks.map(({ isTopic: _drop, ...t }: Task & { isTopic?: boolean }) => t) }
}
