import { useState } from 'react'
import { formatDay } from '@shared/dates'
import { isOverdue, type ListKey } from '@shared/selectors'
import { STATUS_LABELS, TASK_STATUSES, type Task, type TaskStatus } from '@shared/types'
import { useToday } from '../lib/hooks'
import { seriesColor } from '../lib/palette'
import { dispatch, timerCommand, useApp, useData } from '../state/store'
import { Icon } from './Icon'
import { QuickAdd } from './QuickAdd'

/** Kanban board: To Do → Next Action → Doing → Done, with drag & drop. */
export function KanbanBoard({ tasks, list }: { tasks: Task[]; list: ListKey }) {
  const today = useToday()
  const [dragId, setDragId] = useState<string | null>(null)
  const [over, setOver] = useState<{ status: TaskStatus; beforeId: string | null } | null>(null)

  const columns = TASK_STATUSES.map((status) => ({
    status,
    tasks: tasks.filter((t) => t.status === status).sort((a, b) => a.order - b.order)
  }))

  const drop = (status: TaskStatus, beforeId: string | null): void => {
    if (dragId) void dispatch({ type: 'task/move', id: dragId, status, beforeId })
    setDragId(null)
    setOver(null)
  }

  return (
    <div className="kanban">
      {columns.map((col) => (
        <section
          key={col.status}
          className={`kanban-col${over?.status === col.status ? ' drag-over' : ''}`}
          aria-label={STATUS_LABELS[col.status]}
          onDragOver={(e) => {
            e.preventDefault()
            if (over?.status !== col.status || over.beforeId !== null) setOver({ status: col.status, beforeId: null })
          }}
          onDrop={(e) => {
            e.preventDefault()
            drop(col.status, over?.status === col.status ? over.beforeId : null)
          }}
        >
          <header className="kanban-head">
            <span>{STATUS_LABELS[col.status]}</span>
            <span className="nav-count">{col.tasks.length}</span>
          </header>
          <div className="kanban-cards">
            {col.tasks.map((t) => (
              <div
                key={t.id}
                onDragOver={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  if (over?.beforeId !== t.id) setOver({ status: col.status, beforeId: t.id })
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  drop(col.status, t.id)
                }}
              >
                {over?.beforeId === t.id && dragId !== t.id && <div className="drop-marker" />}
                <KanbanCard task={t} today={today} dragging={dragId === t.id} onDragStart={() => setDragId(t.id)} onDragEnd={() => setDragId(null)} />
              </div>
            ))}
          </div>
          <QuickAdd list={list} today={today} status={col.status} placeholder="Add new task" compact />
        </section>
      ))}
    </div>
  )
}

function KanbanCard({ task, today, dragging, onDragStart, onDragEnd }: { task: Task; today: string; dragging: boolean; onDragStart: () => void; onDragEnd: () => void }) {
  const data = useData()
  const timer = useApp((s) => s.timer)
  const select = useApp((s) => s.select)
  const project = task.projectId ? data.projects.find((p) => p.id === task.projectId) : undefined
  const subs = data.tasks.filter((s) => s.parentId === task.id)
  const running = timer?.taskId === task.id && timer.status === 'running' && timer.phase === 'focus'
  return (
    <article
      className={`kanban-card${dragging ? ' dragging' : ''}${task.status === 'done' ? ' done' : ''}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('text/plain', task.id)
        onDragStart()
      }}
      onDragEnd={onDragEnd}
      onClick={() => select(task.id)}
    >
      <div className="kanban-card-top">
        {task.status !== 'done' && (
          <button
            className={`play-btn${running ? ' running' : ''}`}
            aria-label={running ? 'Pause timer' : `Start Pomodoro: ${task.title}`}
            onClick={(e) => {
              e.stopPropagation()
              void timerCommand({ type: 'toggle', taskId: task.id })
            }}
          >
            <Icon name={running ? 'pause' : 'play'} size={11} />
          </button>
        )}
        <span className="kanban-title">{task.title}</span>
      </div>
      <div className="kanban-meta">
        {project && (
          <span className="meta-project">
            <span className="project-dot" style={{ background: seriesColor(project.colorIndex) }} />
            {project.name}
          </span>
        )}
        {subs.length > 0 && (
          <span className="meta-muted">
            <Icon name="check" size={12} /> {subs.filter((s) => s.status === 'done').length}/{subs.length}
          </span>
        )}
        <span className="meta-pomo">
          <Icon name="tomato" size={13} />
          {task.completedPomodoros}/{task.estimatedPomodoros}
        </span>
        {task.dueDate && <span className={isOverdue(task, today) ? 'meta-due overdue' : 'meta-due'}>{formatDay(task.dueDate)}</span>}
      </div>
    </article>
  )
}
