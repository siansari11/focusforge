/**
 * Sample workspace used by "Settings → Load sample data", `--demo` and the
 * smoke test. Deterministic for a given `today` and `seed`.
 */
import { reduce, type Action, type NewTask } from './actions'
import { addDays } from './dates'
import { emptyData } from './defaults'
import type { AppData, ID, Settings } from './types'

export function buildDemoData(today: string, settings?: Settings): AppData {
  let data = emptyData()
  if (settings) data.settings = settings
  let counter = 0
  const now = new Date().toISOString()
  const ctx = { now, newId: () => `demo-${++counter}` }
  const run = (a: Action): ID => {
    const r = reduce(data, a, ctx)
    data = r.data
    return r.createdId ?? ''
  }
  const d = (n: number): string => addDays(today, n)

  const work = run({ type: 'tag/add', name: 'work' })
  const study = run({ type: 'tag/add', name: 'study' })
  const health = run({ type: 'tag/add', name: 'health' })

  const launch = run({ type: 'project/add', project: { name: 'Startup Product Launch', startDate: d(-10), dueDate: d(14) } })
  const essay = run({ type: 'project/add', project: { name: 'Essay Writing', startDate: d(-5), dueDate: d(6) } })
  const site = run({ type: 'project/add', project: { name: 'Website Revamp', startDate: d(-2), dueDate: d(20) } })
  const fitness = run({ type: 'project/add', project: { name: 'Personal Fitness Goals', startDate: d(-14), dueDate: d(30) } })

  const t = (title: string, extra: Partial<NewTask> = {}): ID => run({ type: 'task/add', task: { ...extra, title } })

  // Startup launch
  t('Trademark and legal setup', { projectId: launch, startDate: d(-10), dueDate: d(-3), estimatedPomodoros: 4, tagIds: [work], status: 'done' })
  t('Finalize business plan', { projectId: launch, startDate: d(-8), dueDate: d(2), estimatedPomodoros: 6, tagIds: [work], status: 'next', priority: 3 })
  t('Define product USP', { projectId: launch, startDate: d(-3), dueDate: d(1), plannedFor: today, estimatedPomodoros: 3, tagIds: [work], status: 'next', context: '@computer' })
  t('Adjust features based on feedback', { projectId: launch, startDate: d(-1), dueDate: d(5), plannedFor: today, estimatedPomodoros: 5, tagIds: [work], status: 'doing', priority: 2 })
  t('Schedule meetings with mentors', { projectId: launch, startDate: d(1), dueDate: d(4), estimatedPomodoros: 1, tagIds: [work], context: '@phone' })
  t('Secure funding', { projectId: launch, startDate: d(3), dueDate: d(14), estimatedPomodoros: 8, tagIds: [work], priority: 3 })

  // Essay with sub-tasks
  t('Choose topic', { projectId: essay, startDate: d(-5), dueDate: d(-4), estimatedPomodoros: 1, tagIds: [study], status: 'done' })
  const outline = t('Make an outline', { projectId: essay, startDate: d(-3), dueDate: d(0), plannedFor: today, estimatedPomodoros: 2, tagIds: [study], priority: 2 })
  t('Create a basic outline', { projectId: essay, parentId: outline, status: 'done' })
  t('List main points and evidence', { projectId: essay, parentId: outline, status: 'done' })
  t('Arrange points', { projectId: essay, parentId: outline })
  const draft = t('Write first draft', { projectId: essay, startDate: d(0), dueDate: d(3), plannedFor: today, estimatedPomodoros: 6, tagIds: [study], status: 'doing' })
  t('Write the introduction', { projectId: essay, parentId: draft })
  t('Expand the body points', { projectId: essay, parentId: draft })
  t('Get feedback', { projectId: essay, startDate: d(3), dueDate: d(4), estimatedPomodoros: 1, tagIds: [study] })
  t('Revise and edit', { projectId: essay, startDate: d(4), dueDate: d(6), estimatedPomodoros: 3, tagIds: [study] })

  // Website
  t('Audit current pages', { projectId: site, startDate: d(-2), dueDate: d(2), estimatedPomodoros: 3, status: 'doing', context: '@computer' })
  t('Wireframe new homepage', { projectId: site, startDate: d(2), dueDate: d(8), estimatedPomodoros: 4 })
  t('Migrate blog content', { projectId: site, startDate: d(8), dueDate: d(18), estimatedPomodoros: 10 })

  // Fitness
  t('Morning run 5 km', { projectId: fitness, plannedFor: today, estimatedPomodoros: 2, tagIds: [health], context: '@outside' })
  t('Plan weekly meals', { projectId: fitness, startDate: d(-14), dueDate: d(-12), estimatedPomodoros: 1, tagIds: [health], status: 'done' })
  t('Book a physio check-up', { projectId: fitness, dueDate: d(9), estimatedPomodoros: 1, tagIds: [health], context: '@phone' })

  // Inbox / someday
  t('Reply to Alex about the conference', { plannedFor: today, estimatedPomodoros: 1, context: '@email' })
  t('Learn the basics of watercolor', { someday: true, estimatedPomodoros: 4 })
  t('Read "Deep Work"', { someday: true, estimatedPomodoros: 6 })

  // Two weeks of focus history so reports have something to show.
  const focusable = data.tasks.filter((x) => x.parentId === null && x.status !== 'todo' && !x.someday)
  let seed = 7
  const rand = (): number => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
  for (let back = 13; back >= 0; back--) {
    const day = addDays(today, -back)
    const sessionsToday = back === 0 ? 2 : Math.floor(rand() * 7) + (back % 6 === 5 ? 0 : 1)
    let hour = 8 + Math.floor(rand() * 3)
    let minute = 0
    for (let i = 0; i < sessionsToday; i++) {
      const task = focusable[Math.floor(rand() * focusable.length)]
      const start = new Date(`${day}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`)
      const completed = rand() > 0.12
      const seconds = completed ? 25 * 60 : Math.round(rand() * 20 * 60) + 60
      const end = new Date(start.getTime() + seconds * 1000)
      run({
        type: 'session/record',
        session: { phase: 'focus', taskId: task.id, projectId: task.projectId, startedAt: start.toISOString(), endedAt: end.toISOString(), seconds, completed }
      })
      minute += 30 + Math.floor(rand() * 40)
      hour += Math.floor(minute / 60)
      minute %= 60
      if (hour > 20) break
    }
  }
  return data
}
