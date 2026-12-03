import { useEffect, useState } from 'react'
import { formatDuration } from '@shared/dates'
import { taskProgress } from '@shared/progress'
import { subtasksOf } from '@shared/selectors'
import { STATUS_LABELS, TASK_STATUSES, type Priority, type Task } from '@shared/types'
import { useToday } from '../lib/hooks'
import { navigate } from '../lib/router'
import { dispatch, timerCommand, useApp, useData } from '../state/store'
import { Icon } from './Icon'
import { ReminderField } from '../features/reminders/ReminderField' // feature: reminders
import { StatusNoteField, StatusPill } from '../features/statuses/StatusNoteField' // feature: statuses
import { TopicToggle } from '../features/topics/TopicToggle' // feature: topics

/** Right-hand panel for editing every field of the selected task. */
export function TaskDetail() {
  const data = useData()
  const id = useApp((s) => s.selectedTaskId)
  const select = useApp((s) => s.select)
  const task = data.tasks.find((t) => t.id === id)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') select(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [select])

  if (!task) return null
  return <TaskEditor key={task.id} task={task} />
}

function TaskEditor({ task }: { task: Task }) {
  const data = useData()
  const today = useToday()
  const select = useApp((s) => s.select)
  const [title, setTitle] = useState(task.title)
  const [notes, setNotes] = useState(task.notes)
  const [newSub, setNewSub] = useState('')
  const [newTag, setNewTag] = useState('')
  const subs = subtasksOf(data, task.id)
  const update = (patch: Partial<Task>): void => void dispatch({ type: 'task/update', id: task.id, patch })
  const pct = Math.round(taskProgress(task, data.tasks) * 100)

  // Keep local text in sync if another window edits the same task.
  useEffect(() => setTitle(task.title), [task.title])
  useEffect(() => setNotes(task.notes), [task.notes])

  const addTag = async (): Promise<void> => {
    const name = newTag.trim().replace(/^#/, '')
    setNewTag('')
    if (!name) return
    const id = await dispatch({ type: 'tag/add', name })
    if (id && !task.tagIds.includes(id)) update({ tagIds: [...task.tagIds, id] })
  }

  return (
    <aside className="detail" aria-label="Task details">
      <header className="detail-head">
        <input
          type="checkbox"
          className="check"
          checked={task.status === 'done'}
          aria-label="Completed"
          onChange={() => void dispatch({ type: 'task/toggleComplete', id: task.id })}
        />
        <input
          className="detail-title"
          value={title}
          aria-label="Title"
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => title.trim() && title !== task.title && update({ title: title.trim() })}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <button className="icon-btn" aria-label="Close details" onClick={() => select(null)}>
          <Icon name="close" />
        </button>
      </header>

      <div className="detail-body">
        {task.status !== 'done' && task.status !== 'cancelled' && !task.isTopic && (
          <button
            className="btn primary block"
            onClick={() => {
              void timerCommand({ type: 'start', taskId: task.id })
              navigate('/timer')
            }}
          >
            <Icon name="play" size={14} /> Start Pomodoro
          </button>
        )}

        <div className="detail-progress" title={`${pct}% complete`}>
          <div className="bar">
            <div className="bar-fill" style={{ width: `${pct}%` }} />
          </div>
          <span>{pct}%</span>
        </div>

        <div className="field-grid">
          <label>
            Status
            <select value={task.status} onChange={(e) => update({ status: e.target.value as Task['status'] })}>
              {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <select value={task.priority} onChange={(e) => update({ priority: Number(e.target.value) as Priority })}>
              <option value={0}>None</option>
              <option value={1}>Low</option>
              <option value={2}>Medium</option>
              <option value={3}>High</option>
            </select>
          </label>
          <label>
            Project
            <select value={task.projectId ?? ''} onChange={(e) => update({ projectId: e.target.value || null })}>
              <option value="">Inbox</option>
              {data.projects
                .filter((p) => !p.archived)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Context
            <input
              list="contexts"
              placeholder="@computer"
              defaultValue={task.context}
              onBlur={(e) => {
                const v = e.target.value.trim()
                const ctx = v && !v.startsWith('@') ? `@${v}` : v
                if (ctx !== task.context) update({ context: ctx })
              }}
            />
          </label>
          <label>
            Do on
            <div className="date-with-btn">
              <input type="date" value={task.plannedFor ?? ''} onChange={(e) => update({ plannedFor: e.target.value || null, someday: false })} />
              {task.plannedFor !== today && (
                <button className="btn small" onClick={() => update({ plannedFor: today, someday: false })}>
                  Today
                </button>
              )}
            </div>
          </label>
          <label>
            Deadline
            <input type="date" value={task.dueDate ?? ''} onChange={(e) => update({ dueDate: e.target.value || null })} />
          </label>
          <label>
            Start
            <input type="date" value={task.startDate ?? ''} onChange={(e) => update({ startDate: e.target.value || null })} />
          </label>
          <label>
            Estimated 🍅
            <input
              type="number"
              min={0}
              max={99}
              value={task.estimatedPomodoros}
              onChange={(e) => update({ estimatedPomodoros: Math.max(0, Math.min(99, Number(e.target.value) || 0)) })}
            />
          </label>
        </div>

        <label className="toggle-row">
          <input type="checkbox" checked={task.someday} onChange={(e) => update({ someday: e.target.checked, plannedFor: e.target.checked ? null : task.plannedFor })} />
          Someday / maybe
        </label>

        <div className="detail-stats">
          <span>
            <Icon name="tomato" size={14} /> {task.completedPomodoros} completed
          </span>
          <span>
            <Icon name="timer" size={14} /> {formatDuration(task.focusSeconds)} focused
          </span>
        </div>

        {/* feature: statuses / reminders / topics */}
        <StatusNoteField task={task} update={update} />
        {!['waiting', 'blocked', 'review'].includes(task.status) && <ReminderField task={task} update={update} />}
        <TopicToggle task={task} update={update} />

        <div className="detail-section">
          <div className="detail-label">Tags</div>
          <div className="tag-edit">
            {task.tagIds.map((id) => {
              const tag = data.tags.find((t) => t.id === id)
              return tag ? (
                <button key={id} className="chip removable" onClick={() => update({ tagIds: task.tagIds.filter((x) => x !== id) })} title="Remove tag">
                  #{tag.name} <Icon name="close" size={12} />
                </button>
              ) : null
            })}
            <input
              list="tags"
              className="chip-input"
              placeholder="+ tag"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void addTag()}
              onBlur={() => void addTag()}
            />
          </div>
        </div>

        {/* feature: topics – sub-tasks are full tasks: any level can have its own sub-tasks, and each opens in its own panel. */}
        {task.parentId !== null && <ParentLink parentId={task.parentId} />}
        {(
          <div className="detail-section">
            <div className="detail-label">
              Sub-tasks {subs.length > 0 && `(${subs.filter((s) => s.status === 'done').length}/${subs.length})`}
            </div>
            <ul className="subtask-list">
              {subs.map((s) => (
                <li key={s.id}>
                  <input type="checkbox" className="check" checked={s.status === 'done'} onChange={() => void dispatch({ type: 'task/toggleComplete', id: s.id })} />
                  <button className={`link-btn subtask-open${s.status === 'done' ? ' done' : ''}`} title="Open sub-task" onClick={() => select(s.id)}>
                    {s.title}
                  </button>
                  <StatusPill status={s.status} />
                  {s.remindAt && !s.remindedAt && <Icon name="bell" size={12} />}
                  <button className="icon-btn tiny" aria-label="Delete sub-task" onClick={() => void dispatch({ type: 'task/delete', id: s.id })}>
                    <Icon name="close" size={12} />
                  </button>
                </li>
              ))}
            </ul>
            <input
              className="subtask-input"
              placeholder="Add a sub-task and press Enter"
              value={newSub}
              onChange={(e) => setNewSub(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newSub.trim()) {
                  void dispatch({ type: 'task/add', task: { title: newSub.trim(), parentId: task.id, projectId: task.projectId, estimatedPomodoros: 0 } })
                  setNewSub('')
                }
              }}
            />
          </div>
        )}

        <div className="detail-section">
          <div className="detail-label">Notes</div>
          <textarea
            value={notes}
            rows={5}
            placeholder="Add notes…"
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => notes !== task.notes && update({ notes })}
          />
        </div>

        <button
          className="btn danger"
          onClick={() => {
            if (confirm(`Delete "${task.title}"${subs.length ? ` and its ${subs.length} sub-task(s)` : ''}?`)) {
              void dispatch({ type: 'task/delete', id: task.id })
              select(null)
            }
          }}
        >
          <Icon name="trash" size={14} /> Delete task
        </button>
      </div>

      <datalist id="tags">
        {data.tags.map((t) => (
          <option key={t.id} value={t.name} />
        ))}
      </datalist>
      <datalist id="contexts">
        {[...new Set(data.tasks.map((t) => t.context).filter(Boolean))].map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
    </aside>
  )
}

/** feature: topics – jump back up from a sub-task. */
function ParentLink({ parentId }: { parentId: string }) {
  const data = useData()
  const select = useApp((s) => s.select)
  const parent = data.tasks.find((t) => t.id === parentId)
  if (!parent) return null
  return (
    <button className="link-btn parent-link" onClick={() => select(parent.id)}>
      ↑ Sub-task of <strong>{parent.title}</strong>
    </button>
  )
}
