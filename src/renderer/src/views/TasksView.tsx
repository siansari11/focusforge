import { useState } from 'react'
import { formatDay } from '@shared/dates'
import { projectProgress } from '@shared/progress'
import type { Project } from '@shared/types'
import { groupByDay, pomodorosOnDay, tasksForBoard, tasksForList, type ListKey } from '@shared/selectors'
import { Icon } from '../components/Icon'
import { BoardView } from '../features/board/BoardView' // feature: board
import { QuickAdd } from '../components/QuickAdd'
import { TaskRow } from '../components/TaskRow'
import { useToday } from '../lib/hooks'
import { seriesColor } from '../lib/palette'
import { listPath, navigate } from '../lib/router'
import { dispatch, useData } from '../state/store'
import { tr } from '../features/i18n'
import { TIPS } from '../features/help/tips' // feature: help
import { SORT_LABELS, SORT_OPTIONS, sortTasks, type SortBy } from '@shared/features/sorting'
import { useLocalPref } from '../features/board/prefs'

const TITLES: Record<string, string> = {
  inbox: 'Inbox',
  today: 'Today',
  upcoming: 'Upcoming',
  all: 'All tasks',
  someday: 'Someday',
  logbook: 'Logbook',
  waiting: 'Waiting & blocked', // feature: statuses
  reminders: 'Reminders' // feature: reminders
}

export function TasksView({ list, mode }: { list: ListKey; mode: 'list' | 'board' }) {
  const [sortBy, setSortBy] = useLocalPref<SortBy>('tasks.sortBy', 'manual') // feature: sorting
  const data = useData()
  const today = useToday()
  const done = pomodorosOnDay(data, today)
  const goal = data.settings.dailyGoalPomodoros
  const project = list.kind === 'project' ? data.projects.find((p) => p.id === list.projectId) : undefined

  let title = tr(TITLES[list.kind] ?? '')
  if (list.kind === 'project') title = project?.name ?? 'Project'
  if (list.kind === 'tag') title = `#${data.tags.find((t) => t.id === list.tagId)?.name ?? 'tag'}`
  if (list.kind === 'context') title = list.context
  if (list.kind === 'search') title = `Search: “${list.query}”`
  if (list.kind === 'topic') title = (data.topics ?? []).find((t) => t.id === list.topicId)?.name ?? tr('Topic') // feature: topics

  const canAdd = list.kind !== 'logbook' && list.kind !== 'search' && list.kind !== 'reminders'

  return (
    <div className="tasks-view">
      <header className="view-head">
        <div className="view-title">
          {project && <span className="project-dot big" style={{ background: seriesColor(project.colorIndex) }} />}
          <h1>{title}</h1>
          {list.kind === 'today' && <span className="view-sub">{formatDay(today, { weekday: 'long', month: 'long', day: 'numeric' })}</span>}
        </div>
        <div className="goal" title={tr("Focus intervals completed today vs. your daily goal")}>
          <span>
            {tr("Completed")}{' '}<strong>{done}</strong> / {goal}{' '}{tr("intervals")}
          </span>
          <div className="bar small">
            <div className="bar-fill" style={{ width: `${Math.min(100, (done / Math.max(1, goal)) * 100)}%` }} />
          </div>
        </div>
        {/* feature: sorting */}
        <label className="sort-select">
          <span>{tr('Sort by')}</span>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as SortBy)} data-tip={tr('Order of tasks in this list and in every board column')}>
            {SORT_OPTIONS.map((o) => (
              <option key={o} value={o}>
                {tr(SORT_LABELS[o])}
              </option>
            ))}
          </select>
        </label>
        <div className="segmented" role="tablist" aria-label={tr("View mode")} data-tour="view-mode" data-tip={tr(TIPS.viewMode)}>
          <button role="tab" aria-selected={mode === 'list'} className={mode === 'list' ? 'on' : ''} onClick={() => navigate(listPath(list, 'list'))}>
            <Icon name="list" size={15} />{' '}{tr("List")}
          </button>
          <button role="tab" aria-selected={mode === 'board'} className={mode === 'board' ? 'on' : ''} onClick={() => navigate(listPath(list, 'board'))}>
            <Icon name="board" size={15} />{' '}{tr("Kanban")}
          </button>
        </div>
      </header>

      {project && <ProjectHeader projectId={project.id} />}

      {mode === 'board' ? (
        <BoardView tasks={tasksForBoard(data, list, today)} list={list} sortBy={sortBy} />
      ) : (
        <div className="list-scroll">
          {canAdd && <QuickAdd list={list} today={today} />}
          <TaskListBody list={list} today={today} sortBy={sortBy} />
        </div>
      )}
    </div>
  )
}

function TaskListBody({ list, today, sortBy }: { list: ListKey; today: string; sortBy: SortBy }) {
  const data = useData()
  const tasks = sortTasks(data, tasksForList(data, list, today), sortBy)
  const showProject = list.kind !== 'project'

  if (tasks.length === 0) {
    return (
      <div className="empty">
        <Icon name={list.kind === 'logbook' ? 'logbook' : 'check'} size={28} />
        <p>{list.kind === 'search' ? tr("No matching tasks.") : list.kind === 'logbook' ? tr("Completed tasks will appear here.") : list.kind === 'reminders' ? tr("No reminders yet. Open any task and pick a time under “Reminder”.") : tr("Nothing here yet — add a task above.")}</p>
      </div>
    )
  }

  if (list.kind === 'upcoming') {
    return (
      <>
        {groupByDay(tasks).map((g) => (
          <section key={g.day} className="task-group">
            <h2 className="group-head">{formatDay(g.day, { weekday: 'short', month: 'short', day: 'numeric' })}</h2>
            {g.tasks.map((t) => (
              <TaskRow key={t.id} task={t} showProject={showProject} />
            ))}
          </section>
        ))}
      </>
    )
  }

  if (list.kind === 'project') {
    const open = tasks.filter((t) => t.status !== 'done')
    const closed = tasks.filter((t) => t.status === 'done')
    return (
      <>
        <section className="task-group">
          {open.map((t) => (
            <TaskRow key={t.id} task={t} showProject={false} />
          ))}
        </section>
        {closed.length > 0 && (
          <section className="task-group">
            <h2 className="group-head">{tr("Completed")}</h2>
            {closed.map((t) => (
              <TaskRow key={t.id} task={t} showProject={false} />
            ))}
          </section>
        )}
      </>
    )
  }

  return (
    <section className="task-group">
      {tasks.map((t) => (
        <TaskRow key={t.id} task={t} showProject={showProject} />
      ))}
    </section>
  )
}

/** Project progress, dates and actions. */
function ProjectHeader({ projectId }: { projectId: string }) {
  const data = useData()
  const project = data.projects.find((p) => p.id === projectId)!
  const [renaming, setRenaming] = useState(false)
  const pct = Math.round(projectProgress(projectId, data.tasks) * 100)
  const tasks = data.tasks.filter((t) => t.projectId === projectId && t.parentId === null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const update = (patch: Partial<Omit<Project, 'id'>>): void => void dispatch({ type: 'project/update', id: projectId, patch })
  const remove = (keepTasks: boolean): void => {
    void dispatch({ type: 'project/delete', id: projectId, keepTasks })
    navigate(keepTasks ? '/list/inbox' : '/list/today')
  }

  return (
    <div className="project-head">
      <div className="project-progress">
        <div className="bar">
          <div className="bar-fill" style={{ width: `${pct}%`, background: seriesColor(project.colorIndex) }} />
        </div>
        <span>
          {pct}% · {tasks.filter((t) => t.status === 'done').length}/{tasks.length}{' '}{tr("tasks")}
        </span>
      </div>
      <label>
        {tr("Start")}{' '}<input type="date" value={project.startDate ?? ''} onChange={(e) => update({ startDate: e.target.value || null })} />
      </label>
      <label>
        {tr("Due")}{' '}<input type="date" value={project.dueDate ?? ''} onChange={(e) => update({ dueDate: e.target.value || null })} />
      </label>
      {renaming ? (
        <input
          autoFocus
          defaultValue={project.name}
          onBlur={(e) => {
            if (e.target.value.trim()) update({ name: e.target.value.trim() })
            setRenaming(false)
          }}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
      ) : (
        <button className="btn small" onClick={() => setRenaming(true)}>
          {tr("Rename")}
        </button>
      )}
      <button className="btn small" onClick={() => update({ colorIndex: (project.colorIndex + 1) % 8 })} title={tr("Cycle colour")}>
        <span className="project-dot" style={{ background: seriesColor(project.colorIndex) }} />{' '}{tr("Colour")}
      </button>
      {/* feature: privacy */}
      <button
        className={`btn small${project.private ? ' on' : ''}`}
        aria-pressed={project.private}
        onClick={() => update({ private: !project.private })}
        data-tip={tr('Hide this project’s task titles and notes after a while without activity (time in Settings → Privacy)')}
      >
        <Icon name="lock" size={13} /> {project.private ? tr('Private') : tr('Make private')}
      </button>
      <button className="btn small" onClick={() => update({ archived: true })} title={tr("Hide from sidebar and charts")}>
        {tr("Archive")}
      </button>
      {confirmDelete ? (
        <span className="confirm-inline" role="group" aria-label={tr("Confirm delete")}>
          <button className="btn small danger" onClick={() => remove(true)}>
            {tr("Delete, keep")}{' '}{tasks.length}{' '}{tr("task(s) in Inbox")}
          </button>
          <button className="btn small danger" onClick={() => remove(false)}>
            {tr("Delete with tasks")}
          </button>
          <button className="btn small" onClick={() => setConfirmDelete(false)}>
            {tr("Cancel")}
          </button>
        </span>
      ) : (
        <button className="btn small danger" onClick={() => setConfirmDelete(true)}>
          {tr("Delete")}
        </button>
      )}
    </div>
  )
}
