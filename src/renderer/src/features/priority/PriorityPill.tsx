/** Feature: priority labels – coloured High / Medium / Low pill for rows and cards. */
import type { Task } from '@shared/types'
import { tr } from '../i18n'

const NAMES = { 1: 'Low', 2: 'Medium', 3: 'High' } as const

export function PriorityPill({ priority }: { priority: Task['priority'] }) {
  if (!priority) return null
  return (
    <span className={`prio-pill prio-${priority}`} title={tr('Priority')}>
      {tr(NAMES[priority])}
    </span>
  )
}
