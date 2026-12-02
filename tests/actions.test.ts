import { describe, expect, it } from 'vitest'
import { harness } from './helpers'

describe('reducer', () => {
  it('adds a task with defaults', () => {
    const h = harness()
    const id = h.run({ type: 'task/add', task: { title: '  Write spec  ' } })
    const t = h.data.tasks[0]
    expect(t).toMatchObject({ id, title: 'Write spec', status: 'todo', estimatedPomodoros: 1, projectId: null })
  })

  it('toggles completion and keeps completedAt consistent', () => {
    const h = harness()
    const id = h.run({ type: 'task/add', task: { title: 'a' } })
    h.run({ type: 'task/toggleComplete', id })
    expect(h.data.tasks[0]).toMatchObject({ status: 'done' })
    expect(h.data.tasks[0].completedAt).not.toBeNull()
    h.run({ type: 'task/toggleComplete', id })
    expect(h.data.tasks[0]).toMatchObject({ status: 'todo', completedAt: null })
  })

  it('deleting a task deletes its sub-tasks', () => {
    const h = harness()
    const p = h.run({ type: 'task/add', task: { title: 'parent' } })
    const c = h.run({ type: 'task/add', task: { title: 'child', parentId: p } })
    h.run({ type: 'task/add', task: { title: 'grandchild', parentId: c } })
    h.run({ type: 'task/add', task: { title: 'other' } })
    h.run({ type: 'task/delete', id: p })
    expect(h.data.tasks.map((t) => t.title)).toEqual(['other'])
  })

  it('moves tasks between Kanban columns and orders them', () => {
    const h = harness()
    const a = h.run({ type: 'task/add', task: { title: 'a', status: 'doing', order: 1000 } })
    const b = h.run({ type: 'task/add', task: { title: 'b', status: 'doing', order: 2000 } })
    const c = h.run({ type: 'task/add', task: { title: 'c' } })
    h.run({ type: 'task/move', id: c, status: 'doing', beforeId: b })
    const doing = h.data.tasks.filter((t) => t.status === 'doing').sort((x, y) => x.order - y.order)
    expect(doing.map((t) => t.id)).toEqual([a, c, b])
    h.run({ type: 'task/move', id: a, status: 'done' })
    expect(h.data.tasks.find((t) => t.id === a)?.completedAt).not.toBeNull()
  })

  it('gives projects distinct palette slots', () => {
    const h = harness()
    for (let i = 0; i < 8; i++) h.run({ type: 'project/add', project: { name: `p${i}` } })
    expect(new Set(h.data.projects.map((p) => p.colorIndex)).size).toBe(8)
  })

  it('deleting a project can keep its tasks in the Inbox', () => {
    const h = harness()
    const p = h.run({ type: 'project/add', project: { name: 'P' } })
    h.run({ type: 'task/add', task: { title: 't', projectId: p } })
    h.run({ type: 'project/delete', id: p, keepTasks: true })
    expect(h.data.tasks[0].projectId).toBeNull()
    const q = h.run({ type: 'project/add', project: { name: 'Q' } })
    h.run({ type: 'task/add', task: { title: 'u', projectId: q } })
    h.run({ type: 'project/delete', id: q, keepTasks: false })
    expect(h.data.tasks.map((t) => t.title)).toEqual(['t'])
  })

  it('tag/add is idempotent by name and tag/delete detaches it', () => {
    const h = harness()
    const a = h.run({ type: 'tag/add', name: 'Work' })
    expect(h.run({ type: 'tag/add', name: 'work' })).toBe(a)
    h.run({ type: 'task/add', task: { title: 't', tagIds: [a] } })
    h.run({ type: 'tag/delete', id: a })
    expect(h.data.tags).toHaveLength(0)
    expect(h.data.tasks[0].tagIds).toEqual([])
  })

  it('recording a focus session credits the task and moves it to Doing', () => {
    const h = harness()
    const t = h.run({ type: 'task/add', task: { title: 't', status: 'next' } })
    h.run({ type: 'session/record', session: { phase: 'focus', taskId: t, projectId: null, startedAt: 'x', endedAt: 'y', seconds: 1500, completed: true } })
    h.run({ type: 'session/record', session: { phase: 'focus', taskId: t, projectId: null, startedAt: 'x', endedAt: 'y', seconds: 300, completed: false } })
    expect(h.data.tasks[0]).toMatchObject({ completedPomodoros: 1, focusSeconds: 1800, status: 'doing' })
    expect(h.data.sessions).toHaveLength(2)
  })

  it('settings/update deep-merges nested objects', () => {
    const h = harness()
    h.run({ type: 'settings/update', patch: { widget: { opacity: 0.5 } } })
    expect(h.data.settings.widget.opacity).toBe(0.5)
    expect(h.data.settings.widget.alwaysOnTop).toBe(true)
  })
})
