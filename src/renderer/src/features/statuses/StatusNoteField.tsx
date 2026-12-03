/**
 * Feature: workflow statuses – extra fields for Waiting / Blocked / In Review:
 * a note on who or what you are waiting for, and a follow-up reminder.
 */
import type { Task } from '@shared/types'
import { ReminderField } from '../reminders/ReminderField'

const NOTE_LABEL: Partial<Record<Task['status'], string>> = {
  waiting: 'Waiting on',
  blocked: 'Blocked by',
  review: 'Reviewer / check'
}

export function StatusNoteField({ task, update }: { task: Task; update: (patch: Partial<Task>) => void }) {
  const label = NOTE_LABEL[task.status]
  if (!label) return null
  return (
    <div className={`status-extra status-${task.status}`}>
      <label>
        {label}
        <input
          key={task.status}
          defaultValue={task.statusNote}
          placeholder={task.status === 'waiting' ? 'e.g. reply from DRV' : task.status === 'blocked' ? 'e.g. missing document' : 'e.g. manager approval'}
          onBlur={(e) => e.target.value.trim() !== task.statusNote && update({ statusNote: e.target.value.trim() })}
        />
      </label>
      <ReminderField task={task} update={update} label="Follow up on" />
    </div>
  )
}

/** Small coloured status label for cards and rows (only for Waiting, Blocked, In Review, Cancelled). */
export function StatusPill({ status }: { status: Task['status'] }) {
  if (status === 'todo' || status === 'next' || status === 'doing' || status === 'done') return null
  const text = { waiting: 'Waiting', blocked: 'Blocked', review: 'In review', cancelled: 'Cancelled' }[status]
  return <span className={`status-pill status-${status}`}>{text}</span>
}
