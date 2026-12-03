/**
 * Feature: topics – mark a task as a topic. Its sub-tasks then get their own
 * lane/column on the board and a card on the Topics page.
 */
import { topicOf } from '@shared/features/topics'
import type { Task } from '@shared/types'
import { listPath, navigate } from '../../lib/router'
import { useData } from '../../state/store'
import { tr } from '../i18n'

export function TopicToggle({ task, update }: { task: Task; update: (patch: Partial<Task>) => void }) {
  const data = useData()
  const parentTopic = task.isTopic ? null : topicOf(data, task)
  return (
    <div className="topic-toggle" data-tour="topic-toggle">
      <label className="inline-check">
        <input type="checkbox" checked={task.isTopic} onChange={(e) => update({ isTopic: e.target.checked })} />
        {tr("Topic – group its sub-tasks (board lanes & Topics page)")}
      </label>
      {task.isTopic && (
        <button className="btn small" onClick={() => navigate(listPath({ kind: 'topic', topicId: task.id }, 'board'))}>
          {tr("Open topic board")}
        </button>
      )}
      {parentTopic && (
        <span className="hint">
          {tr("Part of topic")}{' '}
          <button className="link-btn" onClick={() => navigate(listPath({ kind: 'topic', topicId: parentTopic.id }, 'board'))}>
            {parentTopic.title}
          </button>
        </span>
      )}
    </div>
  )
}
