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
import { QuickAdd } from '../../components/QuickAdd'
import { useToday } from '../../lib/hooks'
import { listPath, navigate } from '../../lib/router'
import { dispatch, useApp, useData } from '../../state/store'
import { StatusPill } from '../statuses/StatusNoteField'

export function TopicsView() {
  const data = useData()
  const today = useToday()
  const [day, setDay] = useState(today)
  const cards = topicsForDay(data, day)

  return (
    <div className="report-view topics-view">
      <header className="view-head">
        <div className="view-title">
          <h1>Topics</h1>
          <span className="view-sub">{formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        </div>
        <div className="btn-row week-nav">
          <button className="btn small" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))}>
            ‹
          </button>
          <button className="btn small" disabled={day === today} onClick={() => setDay(today)}>
            Today
          </button>
          <button className="btn small" aria-label="Next day" onClick={() => setDay(addDays(day, 1))}>
            ›
          </button>
        </div>
      </header>
      <div className="report-scroll">
        {cards.length === 0 ? (
          <div className="empty">
            <Icon name="layers" size={28} />
            <p>No topics yet. Open any task and tick “Topic” – its sub-tasks will be grouped here and on the board.</p>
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
                        <Icon name="layers" size={15} /> <strong>{topic.title}</strong>
                      </button>
                      <span className="nav-count">
                        {done}/{total}
                      </span>
                    </header>
                    <div className="bar small">
                      <div className="bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <h3>{day === today ? 'Today' : formatDay(day)}</h3>
                    {due.length ? <TopicItems tasks={due} /> : <p className="hint">Nothing planned.</p>}
                    {later.length > 0 && (
                      <details>
                        <summary>Other open ({later.length})</summary>
                        <TopicItems tasks={later} />
                      </details>
                    )}
                    <QuickAdd list={{ kind: 'topic', topicId: topic.id }} today={today} compact placeholder="Add to this topic" extra={{ plannedFor: day, projectId: topic.projectId }} />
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
  const select = useApp((s) => s.select)
  return (
    <ul className="topic-items">
      {tasks.map((t) => (
        <li key={t.id}>
          <input type="checkbox" className="check" checked={t.status === 'done'} aria-label={`Done: ${t.title}`} onChange={() => void dispatch({ type: 'task/toggleComplete', id: t.id })} />
          <button className="link-btn" onClick={() => select(t.id)}>
            {t.title}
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
        if (name.trim()) void dispatch({ type: 'task/add', task: { title: name.trim(), isTopic: true, estimatedPomodoros: 0 } })
        setName('')
      }}
    >
      <input value={name} placeholder="New topic name" aria-label="New topic name" onChange={(e) => setName(e.target.value)} />
      <button className="btn small" type="submit">
        <Icon name="plus" size={14} /> Add topic
      </button>
    </form>
  )
}
