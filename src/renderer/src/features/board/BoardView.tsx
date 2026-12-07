/**
 * Feature: board views (Jira-style).
 *
 *   Group by:  none | topic | project
 *   Layout:    lanes   – a row per group, each with the status columns
 *              columns – one column per group; status shown on each card
 *   Sub-tasks as cards: every sub-task gets its own card
 *
 * The choices are remembered per device. Remove the feature by rendering the
 * plain `KanbanBoard` again in TasksView and deleting this folder.
 */
import { useState } from 'react'
import type { NewTask } from '@shared/actions'
import {
  groupTasks,
  topicOf,
  withSubtasks,
  type BoardGroup,
  type BoardGroupBy,
  type BoardLayout
} from '@shared/features/topics'
import type { ListKey } from '@shared/selectors'
import {
  BOARD_STATUSES,
  STATUS_LABELS,
  TASK_STATUSES,
  type AppData,
  type Task,
  type TaskStatus
} from '@shared/types'
import {
  CollapseToggle,
  KanbanBoard,
  KanbanCard,
  type LaneAccept
} from '../../components/KanbanBoard'
import { sortTasks, type SortBy } from '@shared/features/sorting'
import { collapseAll, expandEverything, toggleCollapsed, useCollapsed } from './collapse'
import { QuickAdd } from '../../components/QuickAdd'
import { useToday } from '../../lib/hooks'
import { seriesColor } from '../../lib/palette'
import { dispatch, useData } from '../../state/store'
import { useLocalPref } from './prefs'
import { tr } from '../i18n'
import { TIPS } from '../help/tips'

export function BoardView({ tasks, list, sortBy = 'manual' }: { tasks: Task[]; list: ListKey; sortBy?: SortBy }) {
  const data = useData()
  const [groupBy, setGroupBy] = useLocalPref<BoardGroupBy>('board.groupBy', 'none')
  const [layout, setLayout] = useLocalPref<BoardLayout>('board.layout', 'swimlanes')
  const [subCards, setSubCards] = useLocalPref<boolean>('board.subtaskCards', true)
  const isCollapsed = useCollapsed()
  const [hideEmpty, setHideEmpty] = useLocalPref<boolean>('board.hideEmpty', false)
  // feature: column width – 0 = equal columns that fit the screen, otherwise a fixed width in px
  const [colWidth, setColWidth] = useLocalPref<number>('board.colWidth', 0)

  const cards = expand(data, tasks, groupBy, subCards)
  // "Hide empty columns": only statuses (and topic/project columns) that have at least one card.
  const used = BOARD_STATUSES.filter((s) => cards.some((t) => t.status === s))
  const statuses = hideEmpty && used.length > 0 ? used : BOARD_STATUSES
  const allGroups = groupTasks(data, cards, groupBy)
  const groups =
    hideEmpty && layout === 'columns' ? allGroups.filter((g) => g.tasks.length > 0) : allGroups

  return (
    <div className={`board-view ${colWidth ? 'cols-fixed' : 'cols-fit'}`} style={{ ['--col-w' as string]: `${colWidth || 240}px` }}>
      <div
        className="board-toolbar"
        role="toolbar"
        aria-label={tr('Board options')}
        data-tour="board-options"
        data-tip={tr(TIPS.boardOptions)}
      >
        <label>
          {tr('Group by')}
          <select value={groupBy} onChange={(e) => setGroupBy(e.target.value as BoardGroupBy)}>
            <option value="none">{tr('Nothing')}</option>
            <option value="topic">{tr('Topic')}</option>
            <option value="project">{tr('Project')}</option>
            <option value="tag">{tr('Tag')}</option>
          </select>
        </label>
        {groupBy !== 'none' && (
          <div className="segmented small" role="tablist" aria-label={tr('Layout')}>
            <button
              role="tab"
              aria-selected={layout === 'swimlanes'}
              className={layout === 'swimlanes' ? 'on' : ''}
              onClick={() => setLayout('swimlanes')}
            >
              {tr('Lanes × status')}
            </button>
            <button
              role="tab"
              aria-selected={layout === 'columns'}
              className={layout === 'columns' ? 'on' : ''}
              onClick={() => setLayout('columns')}
            >
              {groupBy === 'topic' ? tr('Topic') : groupBy === 'tag' ? tr('Tag') : tr('Project')} {tr('columns')}
            </button>
          </div>
        )}
        <label className="inline-check">
          <input
            type="checkbox"
            checked={subCards}
            onChange={(e) => setSubCards(e.target.checked)}
          />{' '}
          {tr('Sub-tasks as cards')}
        </label>
        <label className="inline-check">
          <input
            type="checkbox"
            checked={hideEmpty}
            onChange={(e) => setHideEmpty(e.target.checked)}
          />{' '}
          {tr('Hide empty columns')}
        </label>
        {/* feature: column width */}
        <label className="col-width" data-tip={tr('Make all columns the same width to fit the screen, or choose a width')}>
          {tr('Column width')}
          <select value={colWidth ? 'custom' : 'fit'} onChange={(e) => setColWidth(e.target.value === 'fit' ? 0 : 260)}>
            <option value="fit">{tr('Fit to screen')}</option>
            <option value="custom">{tr('Custom')}</option>
          </select>
          {colWidth > 0 && (
            <input type="range" min={160} max={480} step={10} value={colWidth} aria-label={tr('Column width')} onChange={(e) => setColWidth(Number(e.target.value))} />
          )}
        </label>
        {/* feature: collapsible board */}
        <div className="btn-row collapse-all">
          <button
            className="btn small"
            onClick={() =>
              collapseAll(
                'cards',
                cards.map((t) => t.id)
              )
            }
            data-tip={tr('Show only the title of every card')}
          >
            {tr('Collapse all cards')}
          </button>
          <button
            className="btn small"
            onClick={expandEverything}
            data-tip={tr('Open every card, column and lane again')}
          >
            {tr('Expand everything')}
          </button>
        </div>
      </div>

      {groupBy === 'none' ? (
        <KanbanBoard tasks={cards} list={list} statuses={statuses} sortBy={sortBy} />
      ) : layout === 'swimlanes' ? (
        <div className="lanes">
          {groups.map((g) => (
            <section
              key={g.id || 'none'}
              className={`lane${isCollapsed('lanes', laneKey(groupBy, g)) ? ' collapsed' : ''}`}
              aria-label={g.title}
            >
              <LaneHeader group={g} foldKey={laneKey(groupBy, g)} />
              {!isCollapsed('lanes', laneKey(groupBy, g)) && (
                <KanbanBoard
                  tasks={g.tasks}
                  list={list}
                  statuses={statuses}
                  extra={laneDefaults(groupBy, g)}
                  accept={laneAccept(data, groupBy, g)}
                  sortBy={sortBy}
                />
              )}
            </section>
          ))}
          {groups.length === 0 && <p className="empty">{tr('Nothing here yet.')}</p>}
        </div>
      ) : (
        <GroupColumns groups={groups} groupBy={groupBy} list={list} sortBy={sortBy} />
      )}
      {groupBy === 'topic' && !data.tasks.some((t) => t.isTopic) && (
        <p className="hint board-hint">
          {tr('Tip: open a task and tick “Topic” to give it its own lane with all its sub-tasks.')}
        </p>
      )}
    </div>
  )
}

/** Which tasks become cards. */
function expand(data: AppData, tasks: Task[], groupBy: BoardGroupBy, subCards: boolean): Task[] {
  if (subCards) return withSubtasks(data, tasks)
  if (groupBy !== 'topic') return tasks
  // Topic lanes always show the topic's direct items (and those of nested topics).
  const out = [...tasks]
  const seen = new Set(out.map((t) => t.id))
  for (let i = 0; i < out.length; i++) {
    if (!out[i].isTopic) continue
    for (const c of data.tasks.filter((t) => t.parentId === out[i].id))
      if (!seen.has(c.id)) (seen.add(c.id), out.push(c))
  }
  return out
}

function laneDefaults(groupBy: BoardGroupBy, g: BoardGroup): Partial<NewTask> | undefined {
  if (groupBy === 'topic') return g.topic ? { topicId: g.topic.id, projectId: g.topic.projectId } : undefined
  if (groupBy === 'project') return { projectId: g.id || null }
  if (groupBy === 'tag') return g.id ? { tagIds: [g.id] } : undefined
  return undefined
}

/** Dropping a card into another lane/column moves it there (topic, project or tag). */
function laneAccept(data: AppData, groupBy: BoardGroupBy, g: BoardGroup): LaneAccept | undefined {
  if (groupBy === 'topic') return { has: (t) => (topicOf(data, t)?.id ?? '') === g.id, patch: () => ({ topicId: g.topic?.id ?? null }) }
  if (groupBy === 'project') return { has: (t) => (t.projectId ?? '') === g.id, patch: () => ({ projectId: g.id || null }) }
  if (groupBy === 'tag')
    return { has: (t) => (g.id ? t.tagIds.includes(g.id) : t.tagIds.length === 0), patch: (t) => ({ tagIds: g.id ? [...t.tagIds, g.id] : [] }) }
  return undefined
}

/** Fold key for a lane or topic/project column (feature: collapsible board). */
const laneKey = (by: BoardGroupBy, g: BoardGroup): string => `${by}:${g.id || 'none'}`

function LaneHeader({ group, foldKey }: { group: BoardGroup; foldKey: string }) {
  const folded = useCollapsed()('lanes', foldKey)
  const done = group.tasks.filter((t) => t.status === 'done').length
  const total = group.tasks.filter((t) => t.status !== 'cancelled').length
  const pct = total ? Math.round((done / total) * 100) : 0
  return (
    <header className="lane-head">
      <CollapseToggle
        collapsed={folded}
        what="lane"
        onToggle={() => toggleCollapsed('lanes', foldKey)}
      />
      {group.colorIndex !== null && (
        <span className="project-dot" style={{ background: seriesColor(group.colorIndex) }} />
      )}
      <h2>{tr(group.title)}</h2>
      <span className="nav-count">
        {done}/{total} {tr('done')}
      </span>
      <div className="bar small lane-bar">
        <div className="bar-fill" style={{ width: `${pct}%` }} />
      </div>
    </header>
  )
}

/** One column per topic/project; drop a card on a column to move it there. */
function GroupColumns({
  groups,
  groupBy,
  list,
  sortBy
}: {
  groups: BoardGroup[]
  groupBy: BoardGroupBy
  list: ListKey
  sortBy: SortBy
}) {
  const data = useData()
  const today = useToday()
  const [over, setOver] = useState<string | null>(null)
  const isCollapsed = useCollapsed()
  return (
    <div className="kanban group-columns">
      {groups.map((g) => {
        const accept = laneAccept(data, groupBy, g)
        // Manual: by status, then your order. Otherwise the chosen sort decides.
        const sorted =
          sortBy === 'manual'
            ? [...g.tasks].sort((a, b) => TASK_STATUSES.indexOf(a.status) - TASK_STATUSES.indexOf(b.status) || a.order - b.order)
            : sortTasks(data, g.tasks, sortBy)
        return (
          <section
            key={g.id || 'none'}
            className={`kanban-col${over === g.id ? ' drag-over' : ''}${isCollapsed('lanes', laneKey(groupBy, g)) ? ' collapsed' : ''}`}
            aria-label={g.title}
            onDragOver={(e) => {
              e.preventDefault()
              setOver(g.id)
            }}
            onDragLeave={() => setOver(null)}
            onDrop={(e) => {
              e.preventDefault()
              setOver(null)
              const id = e.dataTransfer.getData('text/plain')
              const task = data.tasks.find((t) => t.id === id)
              if (task && accept && !accept.has(task)) void dispatch({ type: 'task/update', id, patch: accept.patch(task) })
            }}
          >
            <LaneHeader group={g} foldKey={laneKey(groupBy, g)} />
            {!isCollapsed('lanes', laneKey(groupBy, g)) && (
              <>
                <div className="kanban-cards">
                  {sorted.map((t) => (
                    <div key={t.id} className="group-card">
                      <KanbanCard
                        task={t}
                        today={today}
                        dragging={false}
                        onDragStart={() => undefined}
                        onDragEnd={() => undefined}
                      />
                      <select
                        className="card-status"
                        aria-label={`Status of ${t.title}`}
                        value={t.status}
                        onChange={(e) =>
                          void dispatch({
                            type: 'task/update',
                            id: t.id,
                            patch: { status: e.target.value as TaskStatus }
                          })
                        }
                      >
                        {TASK_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {tr(STATUS_LABELS[s])}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
                <QuickAdd
                  list={list}
                  today={today}
                  placeholder={tr('Add new task')}
                  compact
                  extra={laneDefaults(groupBy, g)}
                />
              </>
            )}
          </section>
        )
      })}
    </div>
  )
}
