/**
 * Feature: topics – in the task panel:
 *  • pick a topic for this task (like a tag), or type a new one;
 *  • or tick "This task is a topic" so its sub-tasks are grouped under it (like a heading).
 */
import { useState } from 'react'
import { topicOf, topics } from '@shared/features/topics'
import type { Task } from '@shared/types'
import { listPath, navigate } from '../../lib/router'
import { dispatch, useData } from '../../state/store'
import { tr } from '../i18n'

const NEW = '__new__'

export function TopicToggle({ task, update }: { task: Task; update: (patch: Partial<Task>) => void }) {
  const data = useData()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const current = task.isTopic ? null : topicOf(data, task)
  const viaHeading = current !== null && current.id !== task.topicId
  const options = topics(data).filter((t) => t.id !== task.id)

  const create = async (): Promise<void> => {
    const title = name.trim()
    if (!title) return setCreating(false)
    const existing = options.find((t) => t.title.toLowerCase() === title.toLowerCase())
    const id = existing?.id ?? (await dispatch({ type: 'task/add', task: { title, isTopic: true, estimatedPomodoros: 0, projectId: task.projectId } }))
    if (id) update({ topicId: id })
    setName('')
    setCreating(false)
  }

  return (
    <div className="topic-toggle" data-tour="topic-toggle">
      {!task.isTopic && (
        <label className="topic-pick">
          <span>{tr('Topic')}</span>
          {creating ? (
            <input
              autoFocus
              value={name}
              placeholder={tr('New topic name')}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => void create()}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void create()
                if (e.key === 'Escape') setCreating(false)
              }}
            />
          ) : (
            <select
              value={task.topicId ?? (viaHeading ? `heading:${current?.id}` : '')}
              onChange={(e) => {
                if (e.target.value === NEW) setCreating(true)
                else if (!e.target.value.startsWith('heading:')) update({ topicId: e.target.value || null })
              }}
            >
              <option value="">{tr('No topic')}</option>
              {viaHeading && current && <option value={`heading:${current.id}`}>{`${current.title} (${tr('from heading')})`}</option>}
              {options.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
              <option value={NEW}>{tr('+ New topic…')}</option>
            </select>
          )}
          {current && (
            <button className="link-btn" onClick={() => navigate(listPath({ kind: 'topic', topicId: current.id }, 'board'))}>
              {tr('Open')}
            </button>
          )}
        </label>
      )}
      <label className="inline-check">
        <input type="checkbox" checked={task.isTopic} onChange={(e) => update({ isTopic: e.target.checked, topicId: e.target.checked ? null : task.topicId })} />
        {tr('This task is a topic (a heading that groups its sub-tasks)')}
      </label>
      {task.isTopic && (
        <button className="btn small" onClick={() => navigate(listPath({ kind: 'topic', topicId: task.id }, 'board'))}>
          {tr('Open topic board')}
        </button>
      )}
    </div>
  )
}
