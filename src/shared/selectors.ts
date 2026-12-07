/**
 * Read-only queries over {@link AppData}: the GTD lists (Inbox, Today,
 * Upcoming, Someday, Logbook …), search and filters. Pure functions – the UI
 * and the widget call these with the latest snapshot.
 */
import { addDays } from './dates'
import { reminderTasks } from './features/reminders'
import { tasksInTopic } from './features/topics'
import { CLOSED_STATUSES, type AppData, type ID, type ISODate, type Task } from './types'

/** Every list a user can open from the sidebar. */
export type ListKey =
  | { kind: 'inbox' }
  | { kind: 'today' }
  | { kind: 'upcoming' }
  | { kind: 'all' }
  | { kind: 'someday' }
  | { kind: 'logbook' }
  | { kind: 'project'; projectId: ID }
  | { kind: 'tag'; tagId: ID }
  | { kind: 'context'; context: string }
  | { kind: 'search'; query: string }
  // feature: reminders / statuses / topics
  | { kind: 'reminders' }
  | { kind: 'waiting' }
  | { kind: 'topic'; topicId: ID }

export const isDone = (t: Task): boolean => t.status === 'done'
/** Done or cancelled – no longer active. */
export const isClosed = (t: Task): boolean => CLOSED_STATUSES.includes(t.status)
export const isTopLevel = (t: Task): boolean => t.parentId === null

/** A task belongs on Today if planned for/due by today and not parked. */
export function isForToday(t: Task, today: ISODate): boolean {
  if (isClosed(t) || t.someday) return false
  return (t.plannedFor !== null && t.plannedFor <= today) || (t.dueDate !== null && t.dueDate <= today) || t.status === 'doing'
}

export function isOverdue(t: Task, today: ISODate): boolean {
  return !isClosed(t) && t.dueDate !== null && t.dueDate < today
}

function byOrder(a: Task, b: Task): number {
  return b.priority - a.priority || a.order - b.order
}

/**
 * Top-level tasks for a list. Sub-tasks are shown nested under their parent
 * (see {@link subtasksOf}), except in Search where every match is returned.
 */
export function tasksForList(data: AppData, key: ListKey, today: ISODate): Task[] {
  const live = data.tasks.filter((t) => !isClosed(t))
  const top = live.filter(isTopLevel)
  switch (key.kind) {
    case 'inbox':
      return top.filter((t) => t.projectId === null && !t.someday && !t.plannedFor && !t.dueDate).sort(byOrder)
    case 'today':
      return top.filter((t) => isForToday(t, today)).sort(byOrder)
    case 'upcoming':
      return top
        .filter((t) => !t.someday && !isForToday(t, today) && (t.plannedFor ?? t.dueDate ?? t.startDate) !== null)
        .sort((a, b) => upcomingDate(a).localeCompare(upcomingDate(b)) || byOrder(a, b))
    case 'all':
      return top.sort(byOrder)
    case 'someday':
      return top.filter((t) => t.someday).sort(byOrder)
    case 'logbook':
      return data.tasks
        .filter((t) => isClosed(t) && isTopLevel(t))
        .sort((a, b) => (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt))
    case 'project':
      // Projects show finished tasks too (at the bottom) so progress is visible.
      return data.tasks
        .filter((t) => t.projectId === key.projectId && isTopLevel(t))
        .sort((a, b) => Number(isClosed(a)) - Number(isClosed(b)) || byOrder(a, b))
    case 'tag':
      return live.filter((t) => t.tagIds.includes(key.tagId)).sort(byOrder)
    case 'context':
      return live.filter((t) => t.context.toLowerCase() === key.context.toLowerCase()).sort(byOrder)
    case 'search':
      return searchTasks(data, key.query)
    // feature: reminders
    case 'reminders':
      return reminderTasks(data)
    // feature: workflow statuses
    case 'waiting':
      return live.filter((t) => t.status === 'waiting' || t.status === 'blocked' || t.status === 'review').sort((a, b) => (a.remindAt ?? '9').localeCompare(b.remindAt ?? '9') || byOrder(a, b))
    // feature: topics – the topic's sub-tasks (all levels) are listed as their own rows
    case 'topic':
      // Direct sub-tasks plus tasks assigned to the topic; their own sub-tasks nest under them.
      return tasksInTopic(data, key.topicId)
        .filter((t, _i, all) => !all.some((p) => p.id === t.parentId))
        .sort((a, b) => Number(isClosed(a)) - Number(isClosed(b)) || byOrder(a, b))
  }
}

/**
 * Top-level tasks for the Kanban board of a list. Unlike lists, the board
 * also shows finished work in its Done column: tasks finished today for
 * date-based lists, every finished task for project/tag/context boards.
 */
export function tasksForBoard(data: AppData, key: ListKey, today: ISODate): Task[] {
  const open = tasksForList(data, key.kind === 'logbook' ? { kind: 'all' } : key, today)
  if (key.kind === 'project' || key.kind === 'search') return open
  if (key.kind === 'topic' || key.kind === 'reminders' || key.kind === 'waiting') return open
  const doneToday = (t: Task): boolean => isDone(t) && isTopLevel(t) && t.completedAt !== null && localDay(t.completedAt) === today
  const finished = data.tasks.filter((t) => {
    if (!isDone(t) || !isTopLevel(t)) return false
    switch (key.kind) {
      case 'tag':
        return t.tagIds.includes(key.tagId)
      case 'context':
        return t.context.toLowerCase() === key.context.toLowerCase()
      case 'logbook':
        return true
      case 'inbox':
        return doneToday(t) && t.projectId === null
      default:
        return doneToday(t)
    }
  })
  return [...open, ...finished]
}

export function upcomingDate(t: Task): ISODate {
  return t.plannedFor ?? t.dueDate ?? t.startDate ?? '9999-12-31'
}

export function subtasksOf(data: AppData, parentId: ID): Task[] {
  return data.tasks.filter((t) => t.parentId === parentId).sort((a, b) => a.order - b.order)
}

export function searchTasks(data: AppData, query: string): Task[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const tagNames = new Map(data.tags.map((t) => [t.id, t.name.toLowerCase()]))
  return data.tasks
    .filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.notes.toLowerCase().includes(q) ||
        t.context.toLowerCase().includes(q) ||
        t.tagIds.some((id) => tagNames.get(id)?.includes(q))
    )
    .sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || byOrder(a, b))
}

/** Distinct GTD contexts in use, for the sidebar / pickers. */
export function contextsInUse(data: AppData): string[] {
  return [...new Set(data.tasks.map((t) => t.context.trim()).filter(Boolean))].sort()
}

/** Group upcoming tasks by day for the Upcoming list headings. */
export function groupByDay(tasks: Task[]): Array<{ day: ISODate; tasks: Task[] }> {
  const groups = new Map<ISODate, Task[]>()
  for (const t of tasks) {
    const d = upcomingDate(t)
    groups.set(d, [...(groups.get(d) ?? []), t])
  }
  return [...groups.entries()].map(([day, tasks]) => ({ day, tasks }))
}

/** Count of tasks per sidebar list – for the little badges. */
export function listCounts(data: AppData, today: ISODate): Record<string, number> {
  return {
    inbox: tasksForList(data, { kind: 'inbox' }, today).length,
    today: tasksForList(data, { kind: 'today' }, today).length,
    upcoming: tasksForList(data, { kind: 'upcoming' }, today).length,
    someday: tasksForList(data, { kind: 'someday' }, today).length,
    // feature: statuses / reminders
    waiting: tasksForList(data, { kind: 'waiting' }, today).length,
    reminders: data.tasks.filter((t) => t.remindAt !== null && t.remindedAt === null && !isClosed(t)).length
  }
}

/** Focus intervals completed on a given day (for "Completed x / goal"). */
export function pomodorosOnDay(data: AppData, day: ISODate): number {
  const next = addDays(day, 1)
  return data.sessions.filter((s) => s.phase === 'focus' && s.completed && localDay(s.endedAt) >= day && localDay(s.endedAt) < next).length
}

function localDay(iso: string): ISODate {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
