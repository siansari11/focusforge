/**
 * Feature: topics – the "Topic" field in the task panel. Pick a topic or type a
 * new one, like a tag. Sub-tasks without their own topic use their parent's.
 */
import { useState } from 'react'
import { topicOf, topics } from '@shared/features/topics'
import type { Task } from '@shared/types'
import { listPath, navigate } from '../../lib/router'
import { dispatch, useData } from '../../state/store'
import { tr } from '../i18n'

const NEW = '__new__'
const INHERITED = '__inherited__'

export function TopicToggle({ task, update }: { task: Task; update: (patch: Partial<Task>) => void }) {
  const data = useData()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const current = topicOf(data, task)
  const inherited = current !== null && current.id !== task.topicId

  const create = async (): Promise<void> => {
    const title = name.trim()
    if (title) {
      const id = await dispatch({ type: 'topic/add', name: title })
      if (id) update({ topicId: id })
    }
    setName('')
    setCreating(false)
  }

  return (
    <div className="topic-toggle" data-tour="topic-toggle">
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
            value={task.topicId ?? (inherited ? INHERITED : '')}
            onChange={(e) => {
              if (e.target.value === NEW) setCreating(true)
              else if (e.target.value !== INHERITED) update({ topicId: e.target.value || null })
            }}
          >
            <option value="">{tr('No topic')}</option>
            {inherited && current && <option value={INHERITED}>{`${current.name} (${tr('from parent task')})`}</option>}
            {topics(data).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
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
    </div>
  )
}
