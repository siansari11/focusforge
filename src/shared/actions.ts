/**
 * Every change to persisted data is an {@link Action} applied by the pure
 * {@link reduce} function. The main process owns the single source of truth:
 * renderers call `api.dispatch(action)`, the main process reduces, persists and
 * broadcasts the new snapshot to every window (main app + widget).
 *
 * Adding a feature that changes data = add an action type here, handle it in
 * `reduce`, write a test. No IPC plumbing needed.
 */
import { makeProject, makeTag, makeTask } from './defaults'
import { migrate } from './migrations'
import type { AppData, FocusSession, ID, Project, Settings, Tag, Task, TaskStatus } from './types'

export type NewTask = Partial<Omit<Task, 'id' | 'createdAt' | 'updatedAt'>> & { title: string }
export type NewProject = Partial<Omit<Project, 'id' | 'createdAt'>> & { name: string }

export type Action =
  | { type: 'task/add'; task: NewTask }
  | { type: 'task/update'; id: ID; patch: Partial<Omit<Task, 'id'>> }
  | { type: 'task/toggleComplete'; id: ID }
  | { type: 'task/delete'; id: ID }
  /** Move to a Kanban column; optionally place before another task. */
  | { type: 'task/move'; id: ID; status: TaskStatus; beforeId?: ID | null }
  | { type: 'project/add'; project: NewProject }
  | { type: 'project/update'; id: ID; patch: Partial<Omit<Project, 'id'>> }
  /** `keepTasks: true` moves its tasks to the Inbox instead of deleting them. */
  | { type: 'project/delete'; id: ID; keepTasks: boolean }
  | { type: 'tag/add'; name: string; colorIndex?: number }
  | { type: 'tag/update'; id: ID; patch: Partial<Omit<Tag, 'id'>> }
  | { type: 'tag/delete'; id: ID }
  | { type: 'session/record'; session: Omit<FocusSession, 'id'> }
  | { type: 'settings/update'; patch: DeepPartial<Settings> }
  | { type: 'data/replace'; data: unknown }

export type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] }

/** Side inputs that would otherwise make the reducer impure. */
export interface ReduceContext {
  now: string
  newId: () => string
}

/** New state, plus the id of anything an "add" action created (handy for callers). */
export interface ReduceResult {
  data: AppData
  createdId?: ID
}

export function reduce(data: AppData, action: Action, ctx: ReduceContext): ReduceResult {
  switch (action.type) {
    case 'task/add': {
      const id = ctx.newId()
      const task = makeTask({ ...action.task, id, title: action.task.title.trim() || 'Untitled task' }, ctx.now)
      if (task.status === 'done') task.completedAt = ctx.now
      return { data: { ...data, tasks: [...data.tasks, task] }, createdId: id }
    }

    case 'task/update':
      return {
        data: mapTask(data, action.id, (t) => {
          const next = { ...t, ...action.patch, id: t.id, updatedAt: ctx.now }
          // Keep status and completion timestamp consistent.
          if (action.patch.status === 'done' && !t.completedAt) next.completedAt = ctx.now
          if (action.patch.status && action.patch.status !== 'done') next.completedAt = null
          return next
        })
      }

    case 'task/toggleComplete':
      return {
        data: mapTask(data, action.id, (t) =>
          t.status === 'done'
            ? { ...t, status: 'todo', completedAt: null, updatedAt: ctx.now }
            : { ...t, status: 'done', completedAt: ctx.now, updatedAt: ctx.now }
        )
      }

    case 'task/delete': {
      const doomed = collectDescendants(data.tasks, action.id)
      return { data: { ...data, tasks: data.tasks.filter((t) => !doomed.has(t.id)) } }
    }

    case 'task/move': {
      const column = data.tasks
        .filter((t) => t.status === action.status && t.id !== action.id)
        .sort((a, b) => a.order - b.order)
      let order: number
      const idx = action.beforeId ? column.findIndex((t) => t.id === action.beforeId) : -1
      if (idx === -1) order = (column.at(-1)?.order ?? 0) + 1000
      else if (idx === 0) order = column[0].order - 1000
      else order = (column[idx - 1].order + column[idx].order) / 2
      return {
        data: mapTask(data, action.id, (t) => ({
          ...t,
          status: action.status,
          order,
          completedAt: action.status === 'done' ? (t.completedAt ?? ctx.now) : null,
          updatedAt: ctx.now
        }))
      }
    }

    case 'project/add': {
      const id = ctx.newId()
      const colorIndex = action.project.colorIndex ?? nextColorIndex(data.projects.map((p) => p.colorIndex))
      const project = makeProject({ ...action.project, id, colorIndex, name: action.project.name.trim() || 'New project' }, ctx.now)
      return { data: { ...data, projects: [...data.projects, project] }, createdId: id }
    }

    case 'project/update':
      return {
        data: { ...data, projects: data.projects.map((p) => (p.id === action.id ? { ...p, ...action.patch, id: p.id } : p)) }
      }

    case 'project/delete': {
      const projects = data.projects.filter((p) => p.id !== action.id)
      const tasks = action.keepTasks
        ? data.tasks.map((t) => (t.projectId === action.id ? { ...t, projectId: null, updatedAt: ctx.now } : t))
        : data.tasks.filter((t) => t.projectId !== action.id)
      return { data: { ...data, projects, tasks } }
    }

    case 'tag/add': {
      const existing = data.tags.find((t) => t.name.toLowerCase() === action.name.trim().toLowerCase())
      if (existing) return { data, createdId: existing.id }
      const id = ctx.newId()
      const tag = makeTag({ id, name: action.name.trim(), colorIndex: action.colorIndex ?? nextColorIndex(data.tags.map((t) => t.colorIndex)) })
      return { data: { ...data, tags: [...data.tags, tag] }, createdId: id }
    }

    case 'tag/update':
      return { data: { ...data, tags: data.tags.map((t) => (t.id === action.id ? { ...t, ...action.patch, id: t.id } : t)) } }

    case 'tag/delete':
      return {
        data: {
          ...data,
          tags: data.tags.filter((t) => t.id !== action.id),
          tasks: data.tasks.map((t) => (t.tagIds.includes(action.id) ? { ...t, tagIds: t.tagIds.filter((x) => x !== action.id) } : t))
        }
      }

    case 'session/record': {
      const id = ctx.newId()
      const s = action.session
      const sessions = [...data.sessions, { ...s, id }]
      const tasks =
        s.phase === 'focus' && s.taskId
          ? data.tasks.map((t) =>
              t.id === s.taskId
                ? {
                    ...t,
                    focusSeconds: t.focusSeconds + s.seconds,
                    completedPomodoros: t.completedPomodoros + (s.completed ? 1 : 0),
                    // Working on a To-Do pulls it into "Doing" on the board.
                    status: t.status === 'todo' || t.status === 'next' ? 'doing' : t.status,
                    updatedAt: ctx.now
                  }
                : t
            )
          : data.tasks
      return { data: { ...data, sessions, tasks }, createdId: id }
    }

    case 'settings/update':
      return { data: { ...data, settings: deepMerge(data.settings, action.patch) } }

    case 'data/replace':
      return { data: migrate(action.data) }
  }
}

/* ------------------------------------------------------------------------- */

function mapTask(data: AppData, id: ID, fn: (t: Task) => Task): AppData {
  return { ...data, tasks: data.tasks.map((t) => (t.id === id ? fn(t) : t)) }
}

/** The task plus all of its (transitive) sub-tasks. */
export function collectDescendants(tasks: Task[], rootId: ID): Set<ID> {
  const ids = new Set<ID>([rootId])
  let grew = true
  while (grew) {
    grew = false
    for (const t of tasks) {
      if (t.parentId && ids.has(t.parentId) && !ids.has(t.id)) {
        ids.add(t.id)
        grew = true
      }
    }
  }
  return ids
}

/** Least-used palette slot, so new projects get distinct colours. */
function nextColorIndex(used: number[], slots = 8): number {
  const counts = new Array(slots).fill(0)
  for (const i of used) counts[((i % slots) + slots) % slots] += 1
  return counts.indexOf(Math.min(...counts))
}

function deepMerge<T>(base: T, patch: DeepPartial<T>): T {
  const out = { ...base } as Record<string, unknown>
  for (const [k, v] of Object.entries(patch as Record<string, unknown>)) {
    if (v === undefined) continue
    const cur = out[k]
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && cur && typeof cur === 'object' ? deepMerge(cur, v as never) : v
  }
  return out as T
}
