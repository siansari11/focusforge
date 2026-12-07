/**
 * Feature: topics – daily topics page (#/topics).
 * One card per open topic: what is on for the chosen day, everything else
 * still open, and overall progress. Pick another day with the arrows.
 */
import { useState } from 'react'
import { addDays, formatDay } from '@shared/dates'
import { topicsForDay } from '@shared/features/topics'
import type { Task } from '@shared/types'
import { Icon } from '../../components/Icon'
import { seriesColor } from '../../lib/palette'
import { QuickAdd } from '../../components/QuickAdd'
import { useToday } from '../../lib/hooks'
import { listPath, navigate } from '../../lib/router'
import { dispatch, useApp, useData } from '../../state/store'
import { StatusPill } from '../statuses/StatusNoteField'
import { tr } from '../i18n'
import { useMaskedTitle } from '../privacy/privacy'

export function TopicsView() {
  const data = useData()
  const today = useToday()
  const [day, setDay] = useState(today)
  const cards = topicsForDay(data, day)

  return (
    <div className="report-view topics-view">
      <header className="view-head">
        <div className="view-title">
          <h1>{tr("Topics")}</h1>
          <span className="view-sub">{formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        </div>
        <div className="btn-row week-nav">
          <button className="btn small" aria-label={tr("Previous day")} onClick={() => setDay(addDays(day, -1))}>
            ‹
          </button>
          <button className="btn small" disabled={day === today} onClick={() => setDay(today)}>
            {tr("Today")}
          </button>
          <button className="btn small" aria-label={tr("Next day")} onClick={() => setDay(addDays(day, 1))}>
            ›
          </button>
        </div>
      </header>
      <div className="report-scroll">
        {cards.length === 0 ? (
          <div className="empty">
            <Icon name="layers" size={28} />
            <p>{tr("No topics yet. Add one below, or open a task and pick “+ New topic…” in its Topic field.")}</p>
            <NewTopic />
          </div>
        ) : (
          <>
            <div className="topic-grid">
              {cards.map(({ topic, today: due, open, done, total }) => {
                const later = open.filter((t) => !due.includes(t))
                const pct = total ? Math.round((done / total) * 100) : 0
                return (
                  <section key={topic.id} className="chart-card topic-card">
                    <header className="topic-card-head">
                      <button className="link-btn" onClick={() => navigate(listPath({ kind: 'topic', topicId: topic.id }, 'board'))}>
                        <span className="project-dot" style={{ background: seriesColor(topic.colorIndex) }} /> <strong>{topic.name}</strong>
                      </button>
                      <span className="nav-count">
                        {done}/{total}
                      </span>
                      <TopicMenu id={topic.id} name={topic.name} colorIndex={topic.colorIndex} />
                    </header>
                    <div className="bar small">
                      <div className="bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <h3>{day === today ? tr("Today") : formatDay(day)}</h3>
                    {due.length ? <TopicItems tasks={due} /> : <p className="hint">{tr("Nothing planned.")}</p>}
                    {later.length > 0 && (
                      <details>
                        <summary>{tr("Other open (")}{later.length})</summary>
                        <TopicItems tasks={later} />
                      </details>
                    )}
                    <QuickAdd list={{ kind: 'topic', topicId: topic.id }} today={today} compact placeholder={tr("Add to this topic")} extra={{ plannedFor: day, topicId: topic.id }} />
                  </section>
                )
              })}
            </div>
            <NewTopic />
          </>
        )}
      </div>
    </div>
  )
}

function TopicItems({ tasks }: { tasks: Task[] }) {
  const maskTitle = useMaskedTitle()
  const select = useApp((s) => s.select)
  return (
    <ul className="topic-items">
      {tasks.map((t) => (
        <li key={t.id}>
          <input type="checkbox" className="check" checked={t.status === 'done'} aria-label={`Done: ${t.title}`} onChange={() => void dispatch({ type: 'task/toggleComplete', id: t.id })} />
          <button className="link-btn" onClick={() => select(t.id)}>
            {maskTitle(t)}
          </button>
          <StatusPill status={t.status} />
        </li>
      ))}
    </ul>
  )
}

function NewTopic() {
  const [name, setName] = useState('')
  return (
    <form
      className="new-topic"
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim()) void dispatch({ type: 'topic/add', name: name.trim() })
        setName('')
      }}
    >
      <input value={name} placeholder={tr("New topic name")} aria-label={tr("New topic name")} onChange={(e) => setName(e.target.value)} />
      <button className="btn small" type="submit">
        <Icon name="plus" size={14} />{' '}{tr("Add topic")}
      </button>
    </form>
  )
}

/** Rename, recolour or delete a topic (its tasks stay, just without the topic). */
function TopicMenu({ id, name, colorIndex }: { id: string; name: string; colorIndex: number }) {
  const [renaming, setRenaming] = useState(false)
  const [confirm, setConfirm] = useState(false)
  if (renaming)
    return (
      <input
        autoFocus
        className="topic-rename"
        defaultValue={name}
        onBlur={(e) => {
          if (e.target.value.trim()) void dispatch({ type: 'topic/update', id, patch: { name: e.target.value.trim() } })
          setRenaming(false)
        }}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
    )
  return (
    <span className="topic-menu">
      <button className="icon-btn" aria-label={tr('Rename')} onClick={() => setRenaming(true)}>
        <Icon name="edit" size={13} />
      </button>
      <button className="icon-btn" aria-label={tr('Change colour')} onClick={() => void dispatch({ type: 'topic/update', id, patch: { colorIndex: (colorIndex + 1) % 8 } })}>
        <span className="project-dot" style={{ background: seriesColor(colorIndex) }} />
      </button>
      {confirm ? (
        <button className="btn small danger" onClick={() => void dispatch({ type: 'topic/delete', id })}>
          {tr('Delete topic (tasks stay)')}
        </button>
      ) : (
        <button className="icon-btn" aria-label={tr('Delete')} onClick={() => setConfirm(true)}>
          <Icon name="trash" size={13} />
        </button>
      )}
    </span>
  )
}
