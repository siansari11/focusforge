import { describe, expect, it } from 'vitest'
import { SCHEMA_VERSION } from '@shared/defaults'
import { buildDemoData } from '@shared/demo'
import { migrate } from '@shared/migrations'
import { buildProgressRows, projectProgress, taskProgress, taskSpan } from '@shared/progress'
import { parseQuickAddText } from '@shared/quickAdd'
import { isForToday, tasksForBoard, tasksForList } from '@shared/selectors'
import { achievements, breakdown, currentStreak, dailySeries, summarize } from '@shared/stats'
import { toCSV, toICS } from '@shared/exporters'
import { harness } from './helpers'

const TODAY = '2026-03-10'

describe('GTD lists', () => {
  it('Today contains planned, due and in-progress tasks but not someday/done', () => {
    const h = harness()
    h.run({ type: 'task/add', task: { title: 'planned', plannedFor: TODAY } })
    h.run({ type: 'task/add', task: { title: 'overdue', dueDate: '2026-03-01' } })
    h.run({ type: 'task/add', task: { title: 'doing', status: 'doing' } })
    h.run({ type: 'task/add', task: { title: 'future', plannedFor: '2026-03-20' } })
    h.run({ type: 'task/add', task: { title: 'someday', someday: true, plannedFor: TODAY } })
    h.run({ type: 'task/add', task: { title: 'done', plannedFor: TODAY, status: 'done' } })
    const titles = tasksForList(h.data, { kind: 'today' }, TODAY).map((t) => t.title).sort()
    expect(titles).toEqual(['doing', 'overdue', 'planned'])
    expect(tasksForList(h.data, { kind: 'upcoming' }, TODAY).map((t) => t.title)).toEqual(['future'])
    expect(tasksForList(h.data, { kind: 'someday' }, TODAY).map((t) => t.title)).toEqual(['someday'])
    expect(tasksForList(h.data, { kind: 'logbook' }, TODAY).map((t) => t.title)).toEqual(['done'])
  })

  it('Inbox holds unprocessed tasks only', () => {
    const h = harness()
    const p = h.run({ type: 'project/add', project: { name: 'P' } })
    h.run({ type: 'task/add', task: { title: 'raw' } })
    h.run({ type: 'task/add', task: { title: 'in project', projectId: p } })
    h.run({ type: 'task/add', task: { title: 'scheduled', plannedFor: TODAY } })
    expect(tasksForList(h.data, { kind: 'inbox' }, TODAY).map((t) => t.title)).toEqual(['raw'])
  })

  it('search matches title, notes, context and tag names', () => {
    const h = harness()
    const tag = h.run({ type: 'tag/add', name: 'finance' })
    h.run({ type: 'task/add', task: { title: 'Budget', tagIds: [tag] } })
    h.run({ type: 'task/add', task: { title: 'Call', context: '@phone' } })
    h.run({ type: 'task/add', task: { title: 'x', notes: 'remember the budget' } })
    expect(tasksForList(h.data, { kind: 'search', query: 'budget' }, TODAY)).toHaveLength(2)
    expect(tasksForList(h.data, { kind: 'search', query: 'FIN' }, TODAY)).toHaveLength(1)
    expect(tasksForList(h.data, { kind: 'search', query: '@phone' }, TODAY)).toHaveLength(1)
  })

  it('Today board includes tasks finished today in Done', () => {
    const h = harness(undefined, `${TODAY}T10:00:00`)
    h.run({ type: 'task/add', task: { title: 'open', plannedFor: TODAY } })
    h.run({ type: 'task/add', task: { title: 'finished', plannedFor: TODAY, status: 'done' } })
    expect(tasksForBoard(h.data, { kind: 'today' }, TODAY).map((t) => t.title)).toEqual(['open', 'finished'])
  })

  it('isForToday treats past planned dates as today', () => {
    const h = harness()
    h.run({ type: 'task/add', task: { title: 'late', plannedFor: '2026-03-01' } })
    expect(isForToday(h.data.tasks[0], TODAY)).toBe(true)
  })
})

describe('progress model', () => {
  it('uses sub-tasks, then pomodoro estimate, then status', () => {
    const h = harness()
    const p = h.run({ type: 'task/add', task: { title: 'p' } })
    h.run({ type: 'task/add', task: { title: 'a', parentId: p, status: 'done' } })
    h.run({ type: 'task/add', task: { title: 'b', parentId: p } })
    const est = h.run({ type: 'task/add', task: { title: 'est', estimatedPomodoros: 4, completedPomodoros: 2 } })
    const over = h.run({ type: 'task/add', task: { title: 'over', estimatedPomodoros: 1, completedPomodoros: 3 } })
    const doing = h.run({ type: 'task/add', task: { title: 'doing', status: 'doing', estimatedPomodoros: 0 } })
    const all = h.data.tasks
    const get = (id: string) => all.find((t) => t.id === id)!
    expect(taskProgress(get(p), all)).toBe(0.5)
    expect(taskProgress(get(est), all)).toBe(0.5)
    expect(taskProgress(get(over), all)).toBe(0.95) // capped until ticked off
    expect(taskProgress(get(doing), all)).toBe(0.5)
  })

  it('weights project progress by estimate', () => {
    const h = harness()
    const pr = h.run({ type: 'project/add', project: { name: 'P' } })
    h.run({ type: 'task/add', task: { title: 'big', projectId: pr, estimatedPomodoros: 3, status: 'done' } })
    h.run({ type: 'task/add', task: { title: 'small', projectId: pr, estimatedPomodoros: 1 } })
    expect(projectProgress(pr, h.data.tasks)).toBe(0.75)
  })

  it('derives a timeline span from dates with sensible fallbacks', () => {
    const h = harness(undefined, `${TODAY}T08:00:00`)
    h.run({ type: 'task/add', task: { title: 'dated', startDate: '2026-03-01', dueDate: '2026-03-05' } })
    h.run({ type: 'task/add', task: { title: 'undated', estimatedPomodoros: 8 } })
    h.run({ type: 'task/add', task: { title: 'backwards', startDate: '2026-03-09', dueDate: '2026-03-02' } })
    const [a, b, c] = h.data.tasks
    expect(taskSpan(a, TODAY)).toEqual({ start: '2026-03-01', end: '2026-03-05' })
    expect(taskSpan(b, TODAY).start).toBe(TODAY)
    expect(taskSpan(b, TODAY).end >= TODAY).toBe(true)
    const span = taskSpan(c, TODAY)
    expect(span.start <= span.end).toBe(true)
  })

  it('builds one group per project with its tasks', () => {
    const data = buildDemoData(TODAY)
    const groups = buildProgressRows(data, { today: TODAY, includeCompletedProjects: true })
    expect(groups.map((g) => g.project.label)).toEqual(['Startup Product Launch', 'Essay Writing', 'Website Revamp', 'Personal Fitness Goals', 'Inbox'])
    for (const g of groups) {
      expect(g.project.progress).toBeGreaterThanOrEqual(0)
      expect(g.project.progress).toBeLessThanOrEqual(1)
      for (const t of g.tasks) {
        expect(t.span.start >= g.project.span.start).toBe(true)
        expect(t.span.end <= g.project.span.end).toBe(true)
      }
    }
  })
})

describe('stats', () => {
  const data = buildDemoData(TODAY)
  const range = { start: '2026-02-25', end: TODAY }

  it('summarises focus time consistently with the daily series', () => {
    const sum = summarize(data, range)
    const daily = dailySeries(data, range)
    expect(daily).toHaveLength(14)
    expect(Math.abs(daily.reduce((n, d) => n + d.minutes, 0) - sum.focusSeconds / 60)).toBeLessThan(14)
    expect(daily.reduce((n, d) => n + d.pomodoros, 0)).toBe(sum.pomodoros)
  })

  it('folds long breakdowns into "Other"', () => {
    const slices = breakdown(data, range, 'task', 3)
    expect(slices.length).toBeLessThanOrEqual(3)
    expect(slices.at(-1)?.id).toBe('__other')
    const total = breakdown(data, range, 'task', 100).reduce((n, s) => n + s.seconds, 0)
    expect(slices.reduce((n, s) => n + s.seconds, 0)).toBe(total)
  })

  it('computes streaks and achievements', () => {
    expect(currentStreak(data, TODAY)).toBeGreaterThan(0)
    expect(achievements(data).find((a) => a.id === 'first-pomo')?.unlocked).toBe(true)
  })
})

describe('quick add parser', () => {
  it('extracts context, tags, priority and estimate', () => {
    expect(parseQuickAddText('Write report @computer #work #q1 !3 ~4')).toEqual({
      title: 'Write report',
      context: '@computer',
      tagNames: ['work', 'q1'],
      priority: 3,
      estimatedPomodoros: 4
    })
  })
  it('leaves e-mail addresses and plain text alone', () => {
    expect(parseQuickAddText('Email bob@example.com about 2!').title).toBe('Email bob@example.com about 2!')
  })
})

describe('exporters & migrations', () => {
  it('CSV escapes quotes and commas', () => {
    const h = harness()
    h.run({ type: 'task/add', task: { title: 'Say "hi", then leave' } })
    expect(toCSV(h.data)).toContain('"Say ""hi"", then leave"')
  })

  it('ICS includes only open, dated tasks', () => {
    const h = harness()
    h.run({ type: 'task/add', task: { title: 'Dated', dueDate: TODAY } })
    h.run({ type: 'task/add', task: { title: 'Undated' } })
    const ics = toICS(h.data)
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('DTSTART;VALUE=DATE:20260310')
    expect(ics).not.toContain('Undated')
  })

  it('migrate() fills defaults for partial / legacy files', () => {
    const d = migrate({ tasks: [{ id: 'a', title: 'x' }], settings: { focusMinutes: 50, widget: { opacity: 0.8 } } })
    expect(d.schemaVersion).toBe(SCHEMA_VERSION)
    expect(d.tasks[0]).toMatchObject({ id: 'a', status: 'todo', tagIds: [] })
    expect(d.settings.focusMinutes).toBe(50)
    expect(d.settings.widget).toMatchObject({ opacity: 0.8, alwaysOnTop: true })
    expect(migrate('garbage').tasks).toEqual([])
  })
})
