/**
 * Feature: topics, independent sub-tasks and board grouping.
 *
 * Topics are labels like tags (`data.topics`), not tasks. A task gets one via
 * `topicId`; sub-tasks without their own inherit their parent's. Boards can be
 * grouped by topic, project or tag,
 * either as swimlanes (rows of status columns, like Jira) or as one column
 * per group. Sub-tasks can be shown as their own cards.
 *
 * Remove the feature: delete this file, `src/renderer/src/features/board/`,
 * `src/renderer/src/features/topics/`, and the lines marked `feature: topics`.
 */
import { dayOf } from '../dates'
import { CLOSED_STATUSES, type AppData, type ID, type ISODate, type Task, type Topic } from '../types'

export type BoardGroupBy = 'none' | 'topic' | 'project' | 'tag'
export type BoardLayout = 'swimlanes' | 'columns'

export interface BoardGroup {
  /** Topic/project id, or '' for "No topic" / "No project". */
  id: ID
  title: string
  colorIndex: number | null
  /** The topic (topic grouping only). */
  topic: Topic | null
  tasks: Task[]
}

const NO_GROUP = ''

/** The task's topic: its own `topicId`, otherwise the nearest parent's. */
export function topicOf(data: AppData, task: Task): Topic | null {
  const byId = new Map(data.tasks.map((t) => [t.id, t]))
  const topicById = new Map((data.topics ?? []).map((t) => [t.id, t]))
  let cur: Task | undefined = task
  const seen = new Set<ID>()
  while (cur && !seen.has(cur.id)) {
    if (cur.topicId) {
      const topic = topicById.get(cur.topicId)
      if (topic) return topic
    }
    seen.add(cur.id)
    cur = cur.parentId ? byId.get(cur.parentId) : undefined
  }
  return null
}

/** Every task below `id` (children, grandchildren …), in tree order. */
export function descendantsOf(data: AppData, id: ID): Task[] {
  const out: Task[] = []
  const walk = (pid: ID): void => {
    for (const c of data.tasks.filter((t) => t.parentId === pid).sort((a, b) => a.order - b.order)) {
      if (out.includes(c)) continue
      out.push(c)
      walk(c.id)
    }
  }
  walk(id)
  return out
}

/** Everything that belongs to a topic: its sub-tasks plus tasks assigned to it directly. */
export function tasksInTopic(data: AppData, topicId: ID): Task[] {
  return data.tasks.filter((t) => topicOf(data, t)?.id === topicId)
}

export function topics(data: AppData): Topic[] {
  return [...(data.topics ?? [])].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
}

/** Add the sub-tasks of every given task so each can be its own card. */
export function withSubtasks(data: AppData, tasks: Task[]): Task[] {
  const seen = new Set(tasks.map((t) => t.id))
  const out = [...tasks]
  for (const t of tasks) {
    for (const d of descendantsOf(data, t.id)) {
      if (!seen.has(d.id)) {
        seen.add(d.id)
        out.push(d)
      }
    }
  }
  return out
}

/** Split tasks into groups (topic, project or tag). */
export function groupTasks(data: AppData, tasks: Task[], by: BoardGroupBy): BoardGroup[] {
  if (by === 'none') return [{ id: NO_GROUP, title: '', colorIndex: null, topic: null, tasks }]
  const groups = new Map<ID, BoardGroup>()
  const ensure = (id: ID, init: () => Omit<BoardGroup, 'tasks'>): BoardGroup => {
    let g = groups.get(id)
    if (!g) groups.set(id, (g = { ...init(), tasks: [] }))
    return g
  }
  if (by === 'topic') {
    for (const t of tasks) {
      const topic = topicOf(data, t)
      if (topic) ensure(topic.id, () => ({ id: topic.id, title: topic.name, colorIndex: topic.colorIndex, topic })).tasks.push(t)
      else ensure(NO_GROUP, () => ({ id: NO_GROUP, title: 'No topic', colorIndex: null, topic: null })).tasks.push(t)
    }
  } else if (by === 'tag') {
    // A task with several tags appears in each of their columns.
    for (const tag of [...data.tags].sort((a, b) => a.name.localeCompare(b.name))) ensure(tag.id, () => ({ id: tag.id, title: `#${tag.name}`, colorIndex: tag.colorIndex, topic: null }))
    for (const t of tasks) {
      if (t.tagIds.length === 0) ensure(NO_GROUP, () => ({ id: NO_GROUP, title: 'No tag', colorIndex: null, topic: null })).tasks.push(t)
      for (const id of t.tagIds) groups.get(id)?.tasks.push(t)
    }
    for (const [id, g] of groups) if (id !== NO_GROUP && g.tasks.length === 0) groups.delete(id)
  } else {
    for (const t of tasks) {
      const p = t.projectId ? data.projects.find((x) => x.id === t.projectId) : undefined
      if (p) ensure(p.id, () => ({ id: p.id, title: p.name, colorIndex: p.colorIndex, topic: null })).tasks.push(t)
      else ensure(NO_GROUP, () => ({ id: NO_GROUP, title: 'No project (Inbox)', colorIndex: null, topic: null })).tasks.push(t)
    }
  }
  // Named groups first (topics/projects in their own order), "No …" last.
  const tagOrder = new Map([...data.tags].sort((a, b) => a.name.localeCompare(b.name)).map((t, i) => [t.id, i]))
  const order = (g: BoardGroup): number =>
    g.id === NO_GROUP ? Infinity : by === 'topic' ? (g.topic?.order ?? 0) : by === 'tag' ? (tagOrder.get(g.id) ?? 0) : (data.projects.find((p) => p.id === g.id)?.order ?? 0)
  return [...groups.values()].sort((a, b) => order(a) - order(b))
}

/** For the Topics page: open work under each topic that is relevant on `day`. */
export function topicsForDay(data: AppData, day: ISODate): Array<{ topic: Topic; today: Task[]; open: Task[]; done: number; total: number }> {
  return topics(data).map((topic) => {
    const items = tasksInTopic(data, topic.id)
    const open = items.filter((t) => !CLOSED_STATUSES.includes(t.status))
    const today = open.filter(
      (t) => t.status === 'doing' || (t.plannedFor !== null && t.plannedFor <= day) || (t.dueDate !== null && t.dueDate <= day) || (t.remindAt !== null && dayOf(t.remindAt) <= day)
    )
    return { topic, today, open, done: items.filter((t) => t.status === 'done').length, total: items.filter((t) => t.status !== 'cancelled').length }
  })
}
