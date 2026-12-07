import { describe, expect, it } from 'vitest'
import { dueReminders, fireDueReminders, googleCalendarUrl, reminderICS } from '@shared/features/reminders'
import { groupTasks, tasksInTopic, topicOf, topicsForDay, withSubtasks } from '@shared/features/topics'
import { weekStart, weeklySummary } from '@shared/features/weeklySummary'
import { migrate } from '@shared/migrations'
import { tasksForList } from '@shared/selectors'
import { harness } from './helpers'

describe('feature: workflow statuses', () => {
  it('treats cancelled as closed but not completed', () => {
    const h = harness()
    const a = h.run({ type: 'task/add', task: { title: 'A', plannedFor: '2026-03-10' } })
    h.run({ type: 'task/update', id: a, patch: { status: 'cancelled' } })
    expect(tasksForList(h.data, { kind: 'today' }, '2026-03-10')).toHaveLength(0)
    expect(tasksForList(h.data, { kind: 'logbook' }, '2026-03-10').map((t) => t.id)).toEqual([a])
    expect(h.data.tasks[0].completedAt).toBeNull()
  })

  it('lists waiting, blocked and in-review tasks', () => {
    const h = harness()
    h.run({ type: 'task/add', task: { title: 'W', status: 'waiting' } })
    h.run({ type: 'task/add', task: { title: 'B', status: 'blocked' } })
    h.run({ type: 'task/add', task: { title: 'T' } })
    expect(tasksForList(h.data, { kind: 'waiting' }, '2026-03-10').map((t) => t.title).sort()).toEqual(['B', 'W'])
  })

  it('loads old files without the new fields', () => {
    const d = migrate({ schemaVersion: 2, tasks: [{ id: 'x', title: 'Old', status: 'todo' }] })
    expect(d.tasks[0]).toMatchObject({ topicId: null, statusNote: '', remindAt: null, remindedAt: null })
    expect(d.topics).toEqual([])
  })
})

describe('feature: reminders', () => {
  it('fires a due reminder once and re-arms when the time changes', () => {
    const h = harness()
    const id = h.run({ type: 'task/add', task: { title: 'Call DRV', remindAt: '2026-03-10T08:00:00.000Z' } })
    const now = new Date('2026-03-10T08:30:00.000Z')
    expect(dueReminders(h.data, now)).toHaveLength(1)
    const shown: string[] = []
    const store = { get: () => h.data, dispatch: (a: Parameters<typeof h.run>[0]) => h.run(a) }
    expect(fireDueReminders(store, (t) => shown.push(t.title), now)).toBe(1)
    expect(fireDueReminders(store, (t) => shown.push(t.title), now)).toBe(0)
    expect(shown).toEqual(['Call DRV'])
    h.run({ type: 'task/update', id, patch: { remindAt: '2026-03-10T08:20:00.000Z' } })
    expect(dueReminders(h.data, now)).toHaveLength(1)
  })

  it('skips reminders of closed tasks', () => {
    const h = harness()
    h.run({ type: 'task/add', task: { title: 'Done', status: 'done', remindAt: '2026-03-10T08:00:00.000Z' } })
    expect(dueReminders(h.data, new Date('2026-03-11T00:00:00.000Z'))).toHaveLength(0)
  })

  it('builds calendar links without any API', () => {
    const h = harness()
    h.run({ type: 'task/add', task: { title: 'Follow up', status: 'waiting', statusNote: 'reply', remindAt: '2026-03-12T09:00:00.000Z' } })
    const t = h.data.tasks[0]
    expect(googleCalendarUrl(t)).toContain('dates=20260312T090000Z%2F20260312T091500Z')
    expect(reminderICS(t)).toContain('BEGIN:VALARM')
  })
})

describe('feature: topics (labels like tags)', () => {
  function tree() {
    const h = harness()
    const topic = h.run({ type: 'topic/add', name: 'Tax 2025' })!
    const a = h.run({ type: 'task/add', task: { title: 'Collect receipts', topicId: topic, plannedFor: '2026-03-10' } })!
    const a1 = h.run({ type: 'task/add', task: { title: 'Bank statements', parentId: a } })!
    const loose = h.run({ type: 'task/add', task: { title: 'Loose' } })!
    return { h, topic, a, a1, loose }
  }

  it('is not a task, and sub-tasks inherit their parent topic', () => {
    const { h, topic, a1, loose } = tree()
    const byId = (id: string) => h.data.tasks.find((t) => t.id === id)!
    expect(h.data.tasks.some((t) => t.id === topic)).toBe(false)
    expect(topicOf(h.data, byId(a1))?.id).toBe(topic)
    expect(topicOf(h.data, byId(loose))).toBeNull()
    expect(tasksInTopic(h.data, topic)).toHaveLength(2)
  })

  it('groups cards into topic lanes, sub-tasks included', () => {
    const { h, topic } = tree()
    const top = h.data.tasks.filter((t) => t.parentId === null)
    const groups = groupTasks(h.data, withSubtasks(h.data, top), 'topic')
    expect(groups.map((g) => [g.title, g.tasks.length])).toEqual([
      ['Tax 2025', 2],
      ['No topic', 1]
    ])
    expect(groups[0].topic?.id).toBe(topic)
  })

  it('shows what is on today per topic', () => {
    const { h } = tree()
    const [card] = topicsForDay(h.data, '2026-03-10')
    expect(card.today.map((t) => t.title)).toEqual(['Collect receipts'])
    expect(card.open).toHaveLength(2)
  })

  it('deleting a topic keeps its tasks', () => {
    const { h, topic } = tree()
    h.run({ type: 'topic/delete', id: topic })
    expect(h.data.topics).toHaveLength(0)
    expect(h.data.tasks).toHaveLength(3)
    expect(h.data.tasks.every((t) => t.topicId === null)).toBe(true)
  })

  it('converts old topic tasks into topics (and keeps the links)', () => {
    const d = migrate({
      schemaVersion: 2,
      tasks: [
        { id: 'T', title: 'Moving house', isTopic: true, status: 'done', order: 3 },
        { id: 'c', title: 'Book the van', parentId: 'T', status: 'todo' },
        { id: 'x', title: 'Elsewhere', topicId: 'T', status: 'todo' }
      ]
    })
    expect(d.topics.map((t) => [t.id, t.name])).toEqual([['T', 'Moving house']])
    expect(d.tasks.map((t) => t.id)).toEqual(['c', 'x'])
    expect(d.tasks.find((t) => t.id === 'c')).toMatchObject({ parentId: null, topicId: 'T' })
    expect(d.tasks.some((t) => 'isTopic' in t)).toBe(false)
    expect(migrate(d)).toEqual(d) // running again changes nothing
  })
})

describe('feature: weekly summary', () => {
  it('starts weeks on Monday', () => {
    expect(weekStart('2026-03-12')).toBe('2026-03-09') // Thursday → Monday
    expect(weekStart('2026-03-09')).toBe('2026-03-09')
  })

  it('counts finished tasks and writes a recap', () => {
    const h = harness()
    const id = h.run({ type: 'task/add', task: { title: 'A' } })
    h.run({ type: 'task/toggleComplete', id })
    h.run({ type: 'task/add', task: { title: 'B', status: 'blocked' } })
    const w = weeklySummary(h.data, '2026-03-10', '2026-03-10')
    expect(w.completed).toHaveLength(1)
    expect(w.waitingOrBlocked).toHaveLength(1)
    expect(w.text.join(' ')).toContain('You finished 1 task')
    const de = weeklySummary(h.data, '2026-03-10', '2026-03-10', (x, v) => (x.startsWith('You finished 1') ? `Erledigt: 1 (${v?.change})` : x))
    expect(de.text[0]).toContain('Erledigt: 1')
  })
})

describe('feature: sorting', () => {
  it('sorts by priority (high first), then due date', async () => {
    const { sortTasks } = await import('@shared/features/sorting')
    const h = harness()
    h.run({ type: 'task/add', task: { title: 'low', priority: 1 } })
    h.run({ type: 'task/add', task: { title: 'high late', priority: 3, dueDate: '2026-12-20' } })
    h.run({ type: 'task/add', task: { title: 'high soon', priority: 3, dueDate: '2026-12-10' } })
    h.run({ type: 'task/add', task: { title: 'none' } })
    expect(sortTasks(h.data, h.data.tasks, 'priority').map((t) => t.title)).toEqual(['high soon', 'high late', 'low', 'none'])
    expect(sortTasks(h.data, h.data.tasks, 'manual')).toBe(h.data.tasks)
  })
})

describe('feature: tag columns', () => {
  it('shows a task in every tag column it has', () => {
    const h = harness()
    const a = h.run({ type: 'tag/add', name: 'calls' })
    const b = h.run({ type: 'tag/add', name: 'admin' })
    h.run({ type: 'task/add', task: { title: 'Both', tagIds: [a!, b!] } })
    h.run({ type: 'task/add', task: { title: 'None' } })
    const groups = groupTasks(h.data, h.data.tasks, 'tag')
    expect(groups.map((g) => [g.title, g.tasks.length])).toEqual([
      ['#admin', 1],
      ['#calls', 1],
      ['No tag', 1]
    ])
  })
})
