import { useState } from 'react'
import type { NewTask } from '@shared/actions'
import { parseQuickAddText } from '@shared/quickAdd'
import type { ListKey } from '@shared/selectors'
import type { TaskStatus } from '@shared/types'
import { dispatch } from '../state/store'
import { Icon } from './Icon'
import { tr } from '../features/i18n'
import { TIPS } from '../features/help/tips' // feature: help

/**
 * New tasks inherit the context of the list they're created in: added on
 * Today → planned for today, in a project → belongs to it, etc.
 */
export function defaultsForList(list: ListKey, today: string): Partial<NewTask> {
  switch (list.kind) {
    case 'today':
      return { plannedFor: today }
    case 'project':
      return { projectId: list.projectId }
    case 'someday':
      return { someday: true }
    case 'tag':
      return { tagIds: [list.tagId] }
    case 'context':
      return { context: list.context }
    case 'upcoming':
      return { plannedFor: today }
    // feature: topics / statuses
    case 'topic':
      return { parentId: list.topicId }
    case 'waiting':
      return { status: 'waiting' }
    default:
      return {}
  }
}

/** Parse quick-add syntax (see `@shared/quickAdd`) and create any new tags. */
export async function parseQuickAdd(text: string): Promise<NewTask> {
  const { title, context, tagNames, priority, estimatedPomodoros } = parseQuickAddText(text)
  const tagIds: string[] = []
  for (const name of tagNames) {
    const id = await dispatch({ type: 'tag/add', name })
    if (id) tagIds.push(id)
  }
  return {
    title,
    ...(context ? { context } : {}),
    ...(tagIds.length ? { tagIds } : {}),
    ...(priority !== undefined ? { priority } : {}),
    ...(estimatedPomodoros !== undefined ? { estimatedPomodoros } : {})
  }
}

export function QuickAdd({
  list,
  today,
  status,
  placeholder = 'Add a task…  (@context #tag !priority ~pomodoros)',
  compact = false,
  extra
}: {
  list: ListKey
  today: string
  status?: TaskStatus
  placeholder?: string
  compact?: boolean
  /** Extra defaults, e.g. the topic/project of a board lane. */
  extra?: Partial<NewTask>
}) {
  const [text, setText] = useState('')
  const submit = async (): Promise<void> => {
    if (!text.trim()) return
    const parsed = await parseQuickAdd(text)
    const defaults = { ...defaultsForList(list, today), ...extra }
    await dispatch({
      type: 'task/add',
      task: { ...defaults, ...parsed, tagIds: [...(defaults.tagIds ?? []), ...(parsed.tagIds ?? [])], ...(status ? { status } : {}) }
    })
    setText('')
  }
  return (
    <div className={compact ? 'quick-add compact' : 'quick-add'} data-tour={compact ? undefined : 'quick-add'} data-tip={compact ? undefined : tr(TIPS.quickAdd)}>
      <Icon name="plus" size={16} />
      <input
        value={text}
        placeholder={tr(placeholder)}
        aria-label={tr("New task")}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void submit()
          if (e.key === 'Escape') setText('')
        }}
      />
    </div>
  )
}
