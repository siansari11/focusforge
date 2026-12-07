/**
 * Feature: sorting – order tasks in lists and inside board columns.
 * "manual" keeps the order you dragged them into.
 */
import type { AppData, Task } from '../types'

export const SORT_OPTIONS = ['manual', 'priority', 'due', 'project', 'title', 'created'] as const
export type SortBy = (typeof SORT_OPTIONS)[number]

export const SORT_LABELS: Record<SortBy, string> = {
  manual: 'Manual',
  priority: 'Priority',
  due: 'Due date',
  project: 'Project',
  title: 'Title',
  created: 'Newest first'
}

/** High priority first, then by due date; tasks without a value go last. */
export function sortTasks(data: AppData, tasks: Task[], by: SortBy): Task[] {
  if (by === 'manual') return tasks
  const projectName = new Map(data.projects.map((p) => [p.id, p.name.toLowerCase()]))
  const due = (t: Task): string => t.dueDate ?? t.plannedFor ?? '9999'
  const cmp: Record<Exclude<SortBy, 'manual'>, (a: Task, b: Task) => number> = {
    priority: (a, b) => b.priority - a.priority || due(a).localeCompare(due(b)),
    due: (a, b) => due(a).localeCompare(due(b)) || b.priority - a.priority,
    project: (a, b) =>
      (a.projectId ? (projectName.get(a.projectId) ?? '~') : '~').localeCompare(b.projectId ? (projectName.get(b.projectId) ?? '~') : '~') ||
      b.priority - a.priority,
    title: (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true }),
    created: (a, b) => b.createdAt.localeCompare(a.createdAt)
  }
  return [...tasks].sort((a, b) => cmp[by](a, b) || a.order - b.order)
}
