/**
 * Aggregations for the Report and Achievements views.
 * Input: focus sessions + tasks. Output: plain arrays ready for charting.
 */
import { addDays, dayOf, diffDays, todayISO } from './dates'
import type { AppData, FocusSession, ID, ISODate } from './types'

export interface DateRange {
  start: ISODate
  /** inclusive */
  end: ISODate
}

export type RangePreset = 'today' | '7d' | '30d' | '90d' | 'all'

export function rangeFromPreset(preset: RangePreset, data: AppData, today: ISODate = todayISO()): DateRange {
  switch (preset) {
    case 'today':
      return { start: today, end: today }
    case '7d':
      return { start: addDays(today, -6), end: today }
    case '30d':
      return { start: addDays(today, -29), end: today }
    case '90d':
      return { start: addDays(today, -89), end: today }
    case 'all': {
      const first = data.sessions.reduce<ISODate>((m, s) => (dayOf(s.startedAt) < m ? dayOf(s.startedAt) : m), today)
      return { start: first, end: today }
    }
  }
}

export function focusSessionsIn(data: AppData, range: DateRange): FocusSession[] {
  return data.sessions.filter((s) => {
    if (s.phase !== 'focus') return false
    const d = dayOf(s.startedAt)
    return d >= range.start && d <= range.end
  })
}

export interface Summary {
  focusSeconds: number
  pomodoros: number
  tasksCompleted: number
  /** Average completed pomodoros per active day. */
  avgPerActiveDay: number
}

export function summarize(data: AppData, range: DateRange): Summary {
  const sessions = focusSessionsIn(data, range)
  const days = new Set(sessions.filter((s) => s.completed).map((s) => dayOf(s.startedAt)))
  const pomodoros = sessions.filter((s) => s.completed).length
  return {
    focusSeconds: sessions.reduce((n, s) => n + s.seconds, 0),
    pomodoros,
    tasksCompleted: data.tasks.filter((t) => t.completedAt && dayOf(t.completedAt) >= range.start && dayOf(t.completedAt) <= range.end).length,
    avgPerActiveDay: days.size ? pomodoros / days.size : 0
  }
}

export interface Slice {
  id: ID
  label: string
  colorIndex: number
  seconds: number
  pomodoros: number
}

/**
 * Time & intervals grouped by task or project, largest first. Anything past
 * `limit` folds into a single "Other" slice so charts stay readable.
 */
export function breakdown(data: AppData, range: DateRange, by: 'task' | 'project', limit = 7): Slice[] {
  const projects = new Map(data.projects.map((p) => [p.id, p]))
  const tasks = new Map(data.tasks.map((t) => [t.id, t]))
  const acc = new Map<string, Slice>()
  for (const s of focusSessionsIn(data, range)) {
    const task = s.taskId ? tasks.get(s.taskId) : undefined
    const projectId = task?.projectId ?? s.projectId
    const key = by === 'task' ? (s.taskId ?? '__none') : (projectId ?? '__inbox')
    const project = projectId ? projects.get(projectId) : undefined
    const label = by === 'task' ? (task?.title ?? (s.taskId ? 'Deleted task' : 'No task')) : (project?.name ?? 'Inbox')
    const cur = acc.get(key) ?? { id: key, label, colorIndex: project?.colorIndex ?? 7, seconds: 0, pomodoros: 0 }
    cur.seconds += s.seconds
    cur.pomodoros += s.completed ? 1 : 0
    acc.set(key, cur)
  }
  const sorted = [...acc.values()].sort((a, b) => b.seconds - a.seconds)
  if (sorted.length <= limit) return sorted
  const head = sorted.slice(0, limit - 1)
  const tail = sorted.slice(limit - 1)
  head.push({
    id: '__other',
    label: `Other (${tail.length})`,
    colorIndex: -1,
    seconds: tail.reduce((n, s) => n + s.seconds, 0),
    pomodoros: tail.reduce((n, s) => n + s.pomodoros, 0)
  })
  return head
}

/** Focus minutes per day in the range (zero-filled). */
export function dailySeries(data: AppData, range: DateRange): Array<{ day: ISODate; minutes: number; pomodoros: number }> {
  const n = diffDays(range.start, range.end) + 1
  const rows = Array.from({ length: Math.max(1, n) }, (_, i) => ({ day: addDays(range.start, i), minutes: 0, pomodoros: 0 }))
  const idx = new Map(rows.map((r, i) => [r.day, i]))
  for (const s of focusSessionsIn(data, range)) {
    const i = idx.get(dayOf(s.startedAt))
    if (i === undefined) continue
    rows[i].minutes += s.seconds / 60
    rows[i].pomodoros += s.completed ? 1 : 0
  }
  return rows.map((r) => ({ ...r, minutes: Math.round(r.minutes) }))
}

/** Completed intervals per hour of day (0–23) – "when do I focus best?". */
export function hourlySeries(data: AppData, range: DateRange): Array<{ hour: number; pomodoros: number; minutes: number }> {
  const rows = Array.from({ length: 24 }, (_, hour) => ({ hour, pomodoros: 0, minutes: 0 }))
  for (const s of focusSessionsIn(data, range)) {
    const h = new Date(s.startedAt).getHours()
    rows[h].pomodoros += s.completed ? 1 : 0
    rows[h].minutes += Math.round(s.seconds / 60)
  }
  return rows
}

/** Consecutive days (ending today or yesterday) with ≥1 completed pomodoro. */
export function currentStreak(data: AppData, today: ISODate = todayISO()): number {
  const days = new Set(data.sessions.filter((s) => s.phase === 'focus' && s.completed).map((s) => dayOf(s.endedAt)))
  let cursor = days.has(today) ? today : addDays(today, -1)
  let streak = 0
  while (days.has(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function longestStreak(data: AppData): number {
  const days = [...new Set(data.sessions.filter((s) => s.phase === 'focus' && s.completed).map((s) => dayOf(s.endedAt)))].sort()
  let best = 0
  let run = 0
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && diffDays(days[i - 1], days[i]) === 1 ? run + 1 : 1
    best = Math.max(best, run)
  }
  return best
}

export interface Achievement {
  id: string
  title: string
  description: string
  unlocked: boolean
  /** 0‥1 towards unlocking */
  progress: number
}

/** Local, offline replacement for an online leaderboard. */
export function achievements(data: AppData): Achievement[] {
  const total = data.sessions.filter((s) => s.phase === 'focus' && s.completed).length
  const done = data.tasks.filter((t) => t.status === 'done').length
  const best = longestStreak(data)
  const hours = data.sessions.filter((s) => s.phase === 'focus').reduce((n, s) => n + s.seconds, 0) / 3600
  const mk = (id: string, title: string, description: string, value: number, goal: number): Achievement => ({
    id,
    title,
    description,
    unlocked: value >= goal,
    progress: Math.min(1, value / goal)
  })
  return [
    mk('first-pomo', 'First tomato', 'Complete your first focus interval', total, 1),
    mk('pomo-25', 'Getting into rhythm', 'Complete 25 focus intervals', total, 25),
    mk('pomo-100', 'Centurion', 'Complete 100 focus intervals', total, 100),
    mk('pomo-500', 'Deep worker', 'Complete 500 focus intervals', total, 500),
    mk('hours-10', 'Ten hours in', 'Log 10 hours of focused time', hours, 10),
    mk('hours-100', 'Hundred-hour club', 'Log 100 hours of focused time', hours, 100),
    mk('tasks-10', 'Closer', 'Finish 10 tasks', done, 10),
    mk('tasks-100', 'Finisher', 'Finish 100 tasks', done, 100),
    mk('streak-3', 'On a roll', 'Focus 3 days in a row', best, 3),
    mk('streak-7', 'Full week', 'Focus 7 days in a row', best, 7),
    mk('streak-30', 'Habit formed', 'Focus 30 days in a row', best, 30)
  ]
}
