import { useState } from 'react'
import { formatDay } from '@shared/dates'
import { isOverdue, subtasksOf } from '@shared/selectors'
import type { Task } from '@shared/types'
import { useToday } from '../lib/hooks'
import { seriesColor } from '../lib/palette'
import { dispatch, timerCommand, useApp, useData } from '../state/store'
import { Icon } from './Icon'
import { formatReminder } from '../features/reminders/ReminderField' // feature: reminders
import { StatusPill } from '../features/statuses/StatusNoteField' // feature: statuses
import { tr } from '../features/i18n'
import { PriorityPill } from '../features/priority/PriorityPill' // feature: priority
import { useMaskedTitle } from '../features/privacy/privacy' // feature: privacy
import { topicOf } from '@shared/features/topics' // feature: topics

/** Checkbox + play button + title + metadata – used by every task list. */
export function TaskRow({ task, showProject = true, depth = 0 }: { task: Task; showProject?: boolean; depth?: number }) {
  const maskTitle = useMaskedTitle() // feature: privacy
  const data = useData()
  const topic = task.parentId === null ? topicOf(data, task) : null // feature: topics (sub-tasks inherit, so shown only on the top task)
  const today = useToday()
  const timer = useApp((s) => s.timer)
  const selected = useApp((s) => s.selectedTaskId === task.id)
  const select = useApp((s) => s.select)
  const subs = subtasksOf(data, task.id)
  const [open, setOpen] = useState(true)
  const project = task.projectId ? data.projects.find((p) => p.id === task.projectId) : undefined
  const done = task.status === 'done'
  const active = timer?.taskId === task.id && timer.phase === 'focus' && timer.status !== 'idle'
  const running = active && timer?.status === 'running'

  return (
    <>
      <div
        className={`task-row${selected ? ' selected' : ''}${done ? ' done' : ''}${active ? ' active' : ''}`}
        style={{ paddingLeft: 12 + depth * 28 }}
        onClick={() => select(task.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter') select(task.id)
        }}
      >
        {subs.length > 0 ? (
          <button
            className="icon-btn tiny"
            aria-label={open ? tr("Collapse sub-tasks") : tr("Expand sub-tasks")}
            onClick={(e) => {
              e.stopPropagation()
              setOpen(!open)
            }}
          >
            <Icon name={open ? 'chevronDown' : 'chevronRight'} size={14} />
          </button>
        ) : (
          <span className="tiny-spacer" />
        )}
        <input
          type="checkbox"
          className="check"
          checked={done}
          aria-label={done ? `Mark "${task.title}" as not done` : `Complete "${task.title}"`}
          onClick={(e) => e.stopPropagation()}
          onChange={() => void dispatch({ type: 'task/toggleComplete', id: task.id })}
        />
        {depth === 0 && !done ? (
          <button
            className={`play-btn${running ? ' running' : ''}`}
            data-tour="task-play"
            title={running ? tr("Pause") : tr("Start a Pomodoro for this task")}
            aria-label={running ? tr("Pause timer") : `Start Pomodoro: ${task.title}`}
            onClick={(e) => {
              e.stopPropagation()
              void timerCommand({ type: 'toggle', taskId: task.id })
            }}
          >
            <Icon name={running ? 'pause' : 'play'} size={12} />
          </button>
        ) : (
          <span className="play-spacer" />
        )}
        <span className="task-title">{maskTitle(task)}</span>
        <span className="task-meta">
          {/* feature: statuses / reminders / topics */}
          {topic && <span className="meta-chip topic-chip">{topic.name}</span>}
          <StatusPill status={task.status} />
          {task.remindAt && !task.remindedAt && (
            <span className="meta-muted" title={`Reminder: ${formatReminder(task.remindAt)}`}>
              <Icon name="bell" size={12} /> {formatReminder(task.remindAt)}
            </span>
          )}
          <PriorityPill priority={task.priority} />
          {task.context && <span className="meta-chip">{task.context}</span>}
          {task.tagIds.map((id) => {
            const tag = data.tags.find((t) => t.id === id)
            return tag ? (
              <span key={id} className="meta-chip">
                #{tag.name}
              </span>
            ) : null
          })}
          {showProject && project && (
            <span className="meta-project">
              <span className="project-dot" style={{ background: seriesColor(project.colorIndex) }} />
              {project.name}
            </span>
          )}
          {subs.length > 0 && (
            <span className="meta-muted">
              {subs.filter((s) => s.status === 'done').length}/{subs.length}
            </span>
          )}
          {depth === 0 && (task.estimatedPomodoros > 0 || task.completedPomodoros > 0) && (
            <span className="meta-pomo" title={tr("Pomodoros completed / estimated")}>
              <Icon name="tomato" size={14} />
              {task.completedPomodoros}/{task.estimatedPomodoros}
            </span>
          )}
          {task.dueDate && (
            <span className={isOverdue(task, today) ? 'meta-due overdue' : task.dueDate === today ? 'meta-due today' : 'meta-due'}>
              {task.dueDate === today ? tr("Today") : formatDay(task.dueDate)}
            </span>
          )}
        </span>
      </div>
      {open && subs.map((s) => <TaskRow key={s.id} task={s} showProject={false} depth={depth + 1} />)}
    </>
  )
}
