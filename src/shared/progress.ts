/**
 * Progress model behind the "Parallel progress" chart.
 *
 * A task's progress (0‥1) is, in order of preference:
 *   1. done                       → 1
 *   2. has sub-tasks              → share of sub-tasks done
 *   3. has a Pomodoro estimate    → completed / estimated (capped at 95 %
 *                                   until the task is actually ticked off)
 *   4. otherwise                  → 0 (or 0.5 while in "Doing")
 *
 * A project's progress is the estimate-weighted mean of its top-level tasks,
 * so a 6-Pomodoro task moves the bar more than a 1-Pomodoro one.
 *
 * Every row also gets a time span so it can be laid out on a timeline; tasks
 * without dates fall back to sensible defaults (see {@link taskSpan}).
 */
import { addDays, dayOf, maxDate, minDate, todayISO } from './dates'
import type { AppData, ID, ISODate, Project, Task } from './types'

export function taskProgress(task: Task, all: Task[]): number {
  if (task.status === 'done') return 1
  const subs = all.filter((t) => t.parentId === task.id)
  if (subs.length > 0) return subs.filter((t) => t.status === 'done').length / subs.length
  if (task.estimatedPomodoros > 0 && task.completedPomodoros > 0) return Math.min(0.95, task.completedPomodoros / task.estimatedPomodoros)
  return task.status === 'doing' ? 0.5 : 0
}

export function weightOf(task: Task): number {
  return Math.max(1, task.estimatedPomodoros)
}

export function projectProgress(projectId: ID | null, all: Task[]): number {
  const tasks = all.filter((t) => t.projectId === projectId && t.parentId === null)
  if (tasks.length === 0) return 0
  let sum = 0
  let weight = 0
  for (const t of tasks) {
    const w = weightOf(t)
    sum += taskProgress(t, all) * w
    weight += w
  }
  return weight ? sum / weight : 0
}

export interface Span {
  start: ISODate
  end: ISODate
}

/**
 * Where a task sits on the timeline.
 *  start: startDate → plannedFor → day it was created
 *  end:   dueDate → day it was completed → start + ⌈estimate / 4⌉ days
 */
export function taskSpan(task: Task, today: ISODate = todayISO()): Span {
  const start = task.startDate ?? task.plannedFor ?? dayOf(task.createdAt)
  const fallbackEnd = addDays(start, Math.max(0, Math.ceil(task.estimatedPomodoros / 4) - 1))
  let end = task.dueDate ?? (task.completedAt ? dayOf(task.completedAt) : maxDate(fallbackEnd, task.status === 'done' ? start : minDate(today, fallbackEnd)))
  if (end < start) end = start
  return { start: minDate(start, end), end }
}

export interface ProgressRow {
  kind: 'project' | 'task'
  id: ID
  /** For task rows: the project it belongs to (null = Inbox). */
  projectId: ID | null
  label: string
  colorIndex: number
  progress: number
  span: Span
  done: number
  total: number
  overdue: boolean
  /** Pomodoros completed vs. estimated. */
  pomodoros: { done: number; estimated: number }
}

export interface ProgressOptions {
  includeCompletedProjects?: boolean
  includeInbox?: boolean
  includeArchived?: boolean
  today?: ISODate
}

/**
 * Build the rows for the parallel chart: one row per project followed by its
 * top-level tasks. Rows are ordered by project order, then task start date.
 */
export function buildProgressRows(data: AppData, opts: ProgressOptions = {}): Array<{ project: ProgressRow; tasks: ProgressRow[] }> {
  const today = opts.today ?? todayISO()
  const groups: Array<{ project: ProgressRow; tasks: ProgressRow[] }> = []
  const projects: Array<Pick<Project, 'id' | 'name' | 'colorIndex' | 'startDate' | 'dueDate'> & { inbox?: boolean }> = data.projects
    .filter((p) => opts.includeArchived || !p.archived)
    .sort((a, b) => a.order - b.order)
  if (opts.includeInbox ?? true) projects.push({ id: '', name: 'Inbox', colorIndex: 7, startDate: null, dueDate: null, inbox: true })

  for (const p of projects) {
    const pid = p.inbox ? null : p.id
    const tasks = data.tasks.filter((t) => t.projectId === pid && t.parentId === null)
    if (tasks.length === 0 && p.inbox) continue
    const taskRows: ProgressRow[] = tasks
      .map((t) => {
        const subs = data.tasks.filter((s) => s.parentId === t.id)
        return {
          kind: 'task' as const,
          id: t.id,
          projectId: pid,
          label: t.title,
          colorIndex: p.colorIndex,
          progress: taskProgress(t, data.tasks),
          span: taskSpan(t, today),
          done: subs.length ? subs.filter((s) => s.status === 'done').length : Number(t.status === 'done'),
          total: subs.length || 1,
          overdue: t.status !== 'done' && t.dueDate !== null && t.dueDate < today,
          pomodoros: { done: t.completedPomodoros, estimated: t.estimatedPomodoros }
        }
      })
      .sort((a, b) => a.span.start.localeCompare(b.span.start) || a.span.end.localeCompare(b.span.end))

    const progress = projectProgress(pid, data.tasks)
    if (!opts.includeCompletedProjects && tasks.length > 0 && progress >= 1 && !p.inbox) {
      // Completed projects are hidden by default to keep the chart focused.
      continue
    }
    const span = taskRows.reduce<Span | null>(
      (acc, r) => (acc ? { start: minDate(acc.start, r.span.start), end: maxDate(acc.end, r.span.end) } : { ...r.span }),
      null
    ) ?? { start: p.startDate ?? today, end: p.dueDate ?? today }
    if (p.startDate) span.start = minDate(span.start, p.startDate)
    if (p.dueDate) span.end = maxDate(span.end, p.dueDate)

    groups.push({
      project: {
        kind: 'project',
        id: p.inbox ? 'inbox' : p.id,
        projectId: pid,
        label: p.name,
        colorIndex: p.colorIndex,
        progress,
        span,
        done: tasks.filter((t) => t.status === 'done').length,
        total: tasks.length,
        overdue: (p.dueDate !== null && p.dueDate < today && progress < 1) || taskRows.some((r) => r.overdue),
        pomodoros: {
          done: tasks.reduce((n, t) => n + t.completedPomodoros, 0),
          estimated: tasks.reduce((n, t) => n + t.estimatedPomodoros, 0)
        }
      },
      tasks: taskRows
    })
  }
  return groups
}

/** Overall date window covering every row (padded by a day each side). */
export function timelineBounds(groups: Array<{ project: ProgressRow; tasks: ProgressRow[] }>, today: ISODate = todayISO()): Span {
  let start = today
  let end = today
  for (const g of groups) {
    start = minDate(start, g.project.span.start)
    end = maxDate(end, g.project.span.end)
  }
  return { start: addDays(start, -1), end: addDays(end, 1) }
}
