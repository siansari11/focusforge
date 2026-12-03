/**
 * Feature: reminders – the "Reminder" section of the task panel.
 * Set a time (or pick a preset), see whether it was shown, and optionally
 * add it to Google Calendar or any calendar app (.ics) for alerts on every device.
 */
import { getDateLocale } from '@shared/dates'
import { googleCalendarUrl, reminderICS, reminderPresets } from '@shared/features/reminders'
import type { ISODateTime, Task } from '@shared/types'
import { Icon } from '../../components/Icon'
import { tr } from '../i18n'

/** ISO → value for <input type="datetime-local"> (local time, minutes). */
export function toLocalInput(iso: ISODateTime | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function formatReminder(iso: ISODateTime): string {
  return new Date(iso).toLocaleString(getDateLocale(), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function downloadICS(task: Task): void {
  const ics = reminderICS(task)
  if (!ics) return
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `reminder-${task.title.replace(/[^\w-]+/g, '-').slice(0, 40) || 'task'}.ics`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

export function ReminderField({ task, update, label = 'Reminder' }: { task: Task; update: (patch: Partial<Task>) => void; label?: string }) {
  const calUrl = googleCalendarUrl(task)
  return (
    <div className="detail-section reminder-field" data-tour="reminder">
      <div className="detail-label">
        <Icon name="bell" size={13} /> {label}
      </div>
      <div className="reminder-row">
        <input
          type="datetime-local"
          aria-label={label}
          value={toLocalInput(task.remindAt)}
          onChange={(e) => update({ remindAt: e.target.value ? new Date(e.target.value).toISOString() : null })}
        />
        {task.remindAt && (
          <button className="icon-btn" aria-label={tr("Remove reminder")} onClick={() => update({ remindAt: null })}>
            <Icon name="close" size={14} />
          </button>
        )}
      </div>
      <div className="chip-row">
        {reminderPresets().map((p) => (
          <button key={p.label} className="chip-btn" onClick={() => update({ remindAt: p.at })}>
            {tr(p.label)}
          </button>
        ))}
      </div>
      {task.remindAt && (
        <>
          <p className="hint">
            {task.remindedAt ? `✓ Reminder shown ${formatReminder(task.remindedAt)}.` : `In-app reminder on ${formatReminder(task.remindAt)}.`}{' '}{tr("Calendar alerts also work when the app is closed:")}
          </p>
          <div className="btn-row">
            {calUrl && (
              <a className="btn small" href={calUrl} target="_blank" rel="noreferrer">
                <Icon name="calendar" size={14} />{' '}{tr("Add to Google Calendar")}
              </a>
            )}
            <button className="btn small" onClick={() => downloadICS(task)}>
              <Icon name="download" size={14} />{' '}{tr("Other calendar (.ics)")}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
