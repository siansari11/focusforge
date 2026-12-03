/**
 * Feature: weekly summary.
 *
 * Numbers, chart series and a written recap for one Monday–Sunday week,
 * compared with the week before. Pure – the page in
 * `src/renderer/src/features/summary/` only displays it.
 *
 * Remove the feature: delete this file, that folder, and the lines marked
 * `feature: summary` (see docs/FEATURE_MAP.md).
 */
import { addDays, dayOf, formatDay, parseISODate } from '../dates'
import { breakdown, dailySeries, summarize, type Slice } from '../stats'
import { CLOSED_STATUSES, STATUS_LABELS, type AppData, type ISODate, type Task, type TaskStatus } from '../types'
import { topicOf } from './topics'

export interface WeekSummary {
  start: ISODate
  end: ISODate
  focusMinutes: number
  pomodoros: number
  completed: Task[]
  added: number
  prev: { focusMinutes: number; pomodoros: number; completed: number }
  daily: Array<{ day: ISODate; label: string; minutes: number; completed: number }>
  byProject: Slice[]
  /** Completed tasks per topic (topic title → count). */
  byTopic: Array<{ title: string; count: number }>
  /** Open tasks by status right now. */
  openByStatus: Array<{ status: TaskStatus; label: string; count: number }>
  overdue: Task[]
  waitingOrBlocked: Task[]
  /** Plain-language recap, one sentence per entry. */
  text: string[]
}

/** Monday of the week that contains `day`. */
export function weekStart(day: ISODate): ISODate {
  const dow = (parseISODate(day).getDay() + 6) % 7 // Mon = 0
  return addDays(day, -dow)
}

function inRange(iso: string | null, start: ISODate, end: ISODate): boolean {
  if (!iso) return false
  const d = dayOf(iso)
  return d >= start && d <= end
}

function pctChange(now: number, before: number): string {
  if (before === 0) return now > 0 ? 'up from nothing the week before' : 'the same as the week before'
  const p = Math.round(((now - before) / before) * 100)
  return p === 0 ? 'the same as the week before' : `${p > 0 ? 'up' : 'down'} ${Math.abs(p)}% on the week before`
}

export function weeklySummary(data: AppData, anyDayInWeek: ISODate, today: ISODate): WeekSummary {
  const start = weekStart(anyDayInWeek)
  const end = addDays(start, 6)
  const range = { start, end }
  const prevRange = { start: addDays(start, -7), end: addDays(start, -1) }
  const s = summarize(data, range)
  const p = summarize(data, prevRange)

  const completed = data.tasks.filter((t) => t.status === 'done' && inRange(t.completedAt, start, end)).sort((a, b) => (a.completedAt ?? '').localeCompare(b.completedAt ?? ''))
  const added = data.tasks.filter((t) => inRange(t.createdAt, start, end)).length
  const series = dailySeries(data, range)
  const daily = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(start, i)
    return {
      day,
      label: formatDay(day, { weekday: 'short' }),
      minutes: Math.round(series.find((x) => x.day === day)?.minutes ?? 0),
      completed: completed.filter((t) => t.completedAt && dayOf(t.completedAt) === day).length
    }
  })

  const topicCounts = new Map<string, number>()
  for (const t of completed) {
    const title = topicOf(data, t)?.title ?? 'No topic'
    topicCounts.set(title, (topicCounts.get(title) ?? 0) + 1)
  }
  const byTopic = [...topicCounts.entries()].map(([title, count]) => ({ title, count })).sort((a, b) => b.count - a.count)

  const open = data.tasks.filter((t) => !CLOSED_STATUSES.includes(t.status) && !t.isTopic)
  const openByStatus = (['todo', 'next', 'doing', 'waiting', 'blocked', 'review'] as TaskStatus[]).map((status) => ({ status, label: STATUS_LABELS[status], count: open.filter((t) => t.status === status).length }))
  const overdue = open.filter((t) => t.dueDate !== null && t.dueDate < today)
  const waitingOrBlocked = open.filter((t) => t.status === 'waiting' || t.status === 'blocked')

  const focusMinutes = Math.round(s.focusSeconds / 60)
  const prevMinutes = Math.round(p.focusSeconds / 60)
  const bestDay = [...daily].sort((a, b) => b.minutes - a.minutes)[0]
  const byProject = breakdown(data, range, 'project', 6)

  const text: string[] = []
  const hours = (m: number): string => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`)
  text.push(
    completed.length
      ? `You finished ${completed.length} task${completed.length === 1 ? '' : 's'} (${pctChange(completed.length, p.tasksCompleted)}) and added ${added} new one${added === 1 ? '' : 's'}.`
      : `No tasks were marked done this week; ${added} new task${added === 1 ? ' was' : 's were'} added.`
  )
  text.push(
    focusMinutes
      ? `You focused for ${hours(focusMinutes)} across ${s.pomodoros} Pomodoro${s.pomodoros === 1 ? '' : 's'} – ${pctChange(focusMinutes, prevMinutes)}.`
      : 'No focus sessions were logged this week.'
  )
  if (bestDay && bestDay.minutes > 0) text.push(`Your most focused day was ${formatDay(bestDay.day, { weekday: 'long' })} with ${hours(bestDay.minutes)}.`)
  if (byProject.length) text.push(`Most time went to ${byProject[0].label}${byProject[1] ? `, followed by ${byProject[1].label}` : ''}.`)
  if (byTopic.length && byTopic[0].title !== 'No topic') text.push(`Most progress by topic: ${byTopic.slice(0, 3).map((t) => `${t.title} (${t.count})`).join(', ')}.`)
  if (waitingOrBlocked.length) text.push(`${waitingOrBlocked.length} task${waitingOrBlocked.length === 1 ? ' is' : 's are'} waiting or blocked – check follow-ups before next week.`)
  if (overdue.length) text.push(`${overdue.length} open task${overdue.length === 1 ? ' is' : 's are'} past the due date.`)
  if (!waitingOrBlocked.length && !overdue.length) text.push('Nothing is overdue, waiting or blocked. 🎉')

  return {
    start,
    end,
    focusMinutes,
    pomodoros: s.pomodoros,
    completed,
    added,
    prev: { focusMinutes: prevMinutes, pomodoros: p.pomodoros, completed: p.tasksCompleted },
    daily,
    byProject,
    byTopic,
    openByStatus,
    overdue,
    waitingOrBlocked,
    text
  }
}
