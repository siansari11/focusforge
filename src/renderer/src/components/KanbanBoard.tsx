import { useState } from 'react'
import { formatDay } from '@shared/dates'
import { isOverdue, type ListKey } from '@shared/selectors'
import type { NewTask } from '@shared/actions'
import { sortTasks, type SortBy } from '@shared/features/sorting'
import { BOARD_STATUSES, STATUS_LABELS, type Task, type TaskStatus } from '@shared/types'
import { StatusPill } from '../features/statuses/StatusNoteField'
import { toggleCollapsed, useCollapsed } from '../features/board/collapse' // feature: collapsible board
import { PriorityPill } from '../features/priority/PriorityPill' // feature: priority
import { useIsHidden, useMaskedTitle } from '../features/privacy/privacy' // feature: privacy
import { useToday } from '../lib/hooks'
import { seriesColor } from '../lib/palette'
import { dispatch, timerCommand, useApp, useData } from '../state/store'
import { Icon } from './Icon'
import { QuickAdd } from './QuickAdd'
import { tr } from '../features/i18n'

/** Kanban board: one column per status (To Do → … → Done), with drag & drop. */
/**
 * Moving a card in from another lane (feature: topics/board): if `has(task)`
 * is false the task is not in this lane yet, and `patch(task)` moves it in.
 */
export interface LaneAccept {
  has: (t: Task) => boolean
  patch: (t: Task) => Partial<Task>
}

export function KanbanBoard({
  tasks,
  list,
  statuses = BOARD_STATUSES,
  extra,
  accept,
  sortBy = 'manual'
}: {
  tasks: Task[]
  list: ListKey
  statuses?: readonly TaskStatus[]
  extra?: Partial<NewTask>
  accept?: LaneAccept
  /** feature: sorting – order of cards inside each column. */
  sortBy?: SortBy
}) {
  const today = useToday()
  const data = useData()
  const isCollapsed = useCollapsed()
  const [dragId, setDragId] = useState<string | null>(null)
  const [over, setOver] = useState<{ status: TaskStatus; beforeId: string | null } | null>(null)

  const columns = statuses.map((status) => ({
    status,
    tasks: sortTasks(
      data,
      tasks.filter((t) => t.status === status).sort((a, b) => a.order - b.order),
      sortBy
    )
  }))

  const drop = (e: React.DragEvent, status: TaskStatus, beforeId: string | null): void => {
    // The id comes from dataTransfer so cards can also be dropped in from another lane.
    const id = dragId ?? e.dataTransfer.getData('text/plain')
    if (id) {
      const task = data.tasks.find((t) => t.id === id)
      if (task && accept && !accept.has(task)) void dispatch({ type: 'task/update', id, patch: accept.patch(task) })
      void dispatch({ type: 'task/move', id, status, beforeId })
    }
    setDragId(null)
    setOver(null)
  }

  return (
    <div className="kanban">
      {columns.map((col) => (
        <section
          key={col.status}
          className={`kanban-col${over?.status === col.status ? ' drag-over' : ''}${isCollapsed('cols', col.status) ? ' collapsed' : ''}`}
          aria-label={tr(STATUS_LABELS[col.status])}
          onDragOver={(e) => {
            e.preventDefault()
            if (over?.status !== col.status || over.beforeId !== null)
              setOver({ status: col.status, beforeId: null })
          }}
          onDrop={(e) => {
            e.preventDefault()
            drop(e, col.status, over?.status === col.status ? over.beforeId : null)
          }}
        >
          <header className="kanban-head">
            <CollapseToggle
              collapsed={isCollapsed('cols', col.status)}
              what="column"
              onToggle={() => toggleCollapsed('cols', col.status)}
            />
            <span className="kanban-head-label">{tr(STATUS_LABELS[col.status])}</span>
            <span className="nav-count">{col.tasks.length}</span>
          </header>
          {!isCollapsed('cols', col.status) && (
            <>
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
                      drop(e, col.status, t.id)
                    }}
                  >
                    {over?.beforeId === t.id && dragId !== t.id && <div className="drop-marker" />}
                    <KanbanCard
                      task={t}
                      today={today}
                      dragging={dragId === t.id}
                      onDragStart={() => setDragId(t.id)}
                      onDragEnd={() => setDragId(null)}
                    />
                  </div>
                ))}
              </div>
              <QuickAdd
                list={list}
                today={today}
                status={col.status}
                placeholder={tr('Add new task')}
                compact
                extra={extra}
              />
            </>
          )}
        </section>
      ))}
    </div>
  )
}

export function KanbanCard({
  task,
  today,
  dragging,
  onDragStart,
  onDragEnd
}: {
  task: Task
  today: string
  dragging: boolean
  onDragStart: () => void
  onDragEnd: () => void
}) {
  const data = useData()
  const timer = useApp((s) => s.timer)
  const select = useApp((s) => s.select)
  const project = task.projectId ? data.projects.find((p) => p.id === task.projectId) : undefined
  const subs = data.tasks.filter((s) => s.parentId === task.id)
  const parent = task.parentId ? data.tasks.find((p) => p.id === task.parentId) : undefined
  const running = timer?.taskId === task.id && timer.status === 'running' && timer.phase === 'focus'
  const isCollapsed = useCollapsed()
  const folded = isCollapsed('cards', task.id) // feature: collapsible board
  const open = isCollapsed('open', task.id) // feature: fixed-size cards – full text shown
  const maskTitle = useMaskedTitle() // feature: privacy
  const hidden = useIsHidden()(task)
  const hasMore = !hidden && (task.title.length > 48 || task.notes.trim().length > 0)
  return (
    <article
      className={`kanban-card${dragging ? ' dragging' : ''}${task.status === 'done' ? ' done' : ''}${folded ? ' collapsed' : ''}${open ? ' expanded' : ' fixed'}${hidden ? ' private-hidden' : ''}`}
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
            aria-label={running ? tr('Pause timer') : `Start Pomodoro: ${task.title}`}
            onClick={(e) => {
              e.stopPropagation()
              void timerCommand({ type: 'toggle', taskId: task.id })
            }}
          >
            <Icon name={running ? 'pause' : 'play'} size={11} />
          </button>
        )}
        <span className="kanban-title">{maskTitle(task)}</span>
        <CollapseToggle
          collapsed={folded}
          what="card"
          onToggle={() => toggleCollapsed('cards', task.id)}
        />
      </div>
      {!folded && parent && <div className="kanban-parent">↳ {maskTitle(parent)}</div>}
      {!folded && !hidden && task.notes.trim() && <p className="kanban-notes">{task.notes}</p>}
      {!folded && (
        <div className="kanban-meta">
          {project && (
            <span className="meta-project">
              <span
                className="project-dot"
                style={{ background: seriesColor(project.colorIndex) }}
              />
              {project.name}
            </span>
          )}
          {subs.length > 0 && (
            <span className="meta-muted">
              <Icon name="check" size={12} /> {subs.filter((s) => s.status === 'done').length}/
              {subs.length}
            </span>
          )}
          <span className="meta-pomo">
            <Icon name="tomato" size={13} />
            {task.completedPomodoros}/{task.estimatedPomodoros}
          </span>
          <PriorityPill priority={task.priority} />
        <StatusPill status={task.status} />
          {task.remindAt && !task.remindedAt && (
            <span className="meta-muted" title={tr('Reminder set')}>
              <Icon name="bell" size={12} />
            </span>
          )}
          {task.dueDate && (
            <span className={isOverdue(task, today) ? 'meta-due overdue' : 'meta-due'}>
              {formatDay(task.dueDate)}
            </span>
          )}
        </div>
      )}
      {!folded && hasMore && (
        <button
          className="link-btn card-more"
          aria-expanded={open}
          onClick={(e) => {
            e.stopPropagation()
            toggleCollapsed('open', task.id)
          }}
        >
          {open ? tr('Less') : tr('More')}
        </button>
      )}
    </article>
  )
}

/** feature: collapsible board – small chevron that folds a card, column or lane. */
export function CollapseToggle({
  collapsed,
  what,
  onToggle
}: {
  collapsed: boolean
  what: 'card' | 'column' | 'lane'
  onToggle: () => void
}) {
  const label = collapsed
    ? { card: 'Expand card', column: 'Expand column', lane: 'Expand lane' }[what]
    : { card: 'Collapse card', column: 'Collapse column', lane: 'Collapse lane' }[what]
  return (
    <button
      className={`collapse-btn collapse-${what}`}
      aria-expanded={!collapsed}
      aria-label={tr(label)}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      onPointerDown={(e) => e.stopPropagation()}
      draggable={false}
    >
      <Icon name={collapsed ? 'chevronRight' : 'chevronDown'} size={14} />
    </button>
  )
}
