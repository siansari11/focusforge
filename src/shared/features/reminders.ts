/**
 * Feature: reminders & follow-ups.
 *
 * A task's `remindAt` is when to nudge you. Every host (desktop, Chrome
 * extension, web app) calls {@link fireDueReminders} about once a minute: it
 * shows a notification for each due reminder and stamps `remindedAt`, so the
 * same reminder does not fire again on another device after sync.
 *
 * Calendar reminders don't need any Google permission: {@link googleCalendarUrl}
 * opens a pre-filled Google Calendar event, and {@link reminderICS} is a file
 * any calendar app can import.
 *
 * Remove the feature: delete this file, `src/renderer/src/features/reminders/`,
 * and the lines marked `feature: reminders` (see docs/FEATURE_MAP.md).
 */
import type { Action } from '../actions'
import { CLOSED_STATUSES, type AppData, type ISODateTime, type Task } from '../types'

/** How often hosts check (ms). */
export const REMINDER_CHECK_MS = 30_000

export function isReminderDue(t: Task, now: Date = new Date()): boolean {
  return t.remindAt !== null && t.remindedAt === null && !CLOSED_STATUSES.includes(t.status) && Date.parse(t.remindAt) <= now.getTime()
}

export function dueReminders(data: AppData, now: Date = new Date()): Task[] {
  return data.tasks.filter((t) => isReminderDue(t, now))
}

/** Tasks with a reminder that is still pending or was shown but the task is open – for the Reminders list. */
export function reminderTasks(data: AppData): Task[] {
  return data.tasks
    .filter((t) => t.remindAt !== null && !CLOSED_STATUSES.includes(t.status))
    .sort((a, b) => (a.remindAt ?? '').localeCompare(b.remindAt ?? ''))
}

export interface ReminderMessage {
  title: string
  body: string
}

const DE: Record<string, string> = {
  '⏰ Follow up': '⏰ Nachfassen',
  '⏰ Check blocker': '⏰ Hindernis prüfen',
  '⏰ Reminder': '⏰ Erinnerung',
  'Waiting on': 'Warten auf',
  'Blocked by': 'Blockiert durch'
}

/** Notification text; `lang` follows Settings → Language (feature: language). */
export function reminderMessage(t: Task, lang: 'en' | 'de' = 'en'): ReminderMessage {
  const L = (s: string): string => (lang === 'de' ? (DE[s] ?? s) : s)
  if (t.status === 'waiting') return { title: L('⏰ Follow up'), body: t.statusNote ? `${t.title}\n${L('Waiting on')}: ${t.statusNote}` : t.title }
  if (t.status === 'blocked') return { title: L('⏰ Check blocker'), body: t.statusNote ? `${t.title}\n${L('Blocked by')}: ${t.statusNote}` : t.title }
  return { title: L('⏰ Reminder'), body: t.title }
}

interface StoreLike {
  get(): AppData
  dispatch(action: Action): unknown
}

/** Notify for every due reminder and mark it shown. Returns how many fired. */
export function fireDueReminders(store: StoreLike, notify: (task: Task, msg: ReminderMessage) => void, now: Date = new Date()): number {
  const data = store.get()
  const due = dueReminders(data, now)
  for (const t of due) {
    if (data.settings.notifications) notify(t, reminderMessage(t, data.settings.language))
    store.dispatch({ type: 'task/update', id: t.id, patch: { remindedAt: now.toISOString() } })
  }
  return due.length
}

/* ------------------------------------------------------------------------- */
/* Quick picks                                                                */
/* ------------------------------------------------------------------------- */

export interface ReminderPreset {
  label: string
  at: ISODateTime
}

/** "In 1 hour", "This evening", "Tomorrow 9:00", "Monday 9:00", "In 3 days". */
export function reminderPresets(now: Date = new Date()): ReminderPreset[] {
  const at = (d: Date): ISODateTime => d.toISOString()
  const day = (offset: number, hour: number): Date => {
    const d = new Date(now)
    d.setDate(d.getDate() + offset)
    d.setHours(hour, 0, 0, 0)
    return d
  }
  const presets: ReminderPreset[] = [{ label: 'In 1 hour', at: at(new Date(now.getTime() + 3_600_000)) }]
  if (now.getHours() < 17) presets.push({ label: 'This evening', at: at(day(0, 18)) })
  presets.push({ label: 'Tomorrow 9:00', at: at(day(1, 9)) })
  presets.push({ label: 'In 3 days', at: at(day(3, 9)) })
  const toMonday = ((8 - now.getDay()) % 7) || 7
  presets.push({ label: 'Next Monday', at: at(day(toMonday, 9)) })
  return presets
}

/* ------------------------------------------------------------------------- */
/* Calendar                                                                   */
/* ------------------------------------------------------------------------- */

/** `20261203T090000Z` */
function calStamp(iso: ISODateTime): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function eventDetails(t: Task): string {
  const parts = [t.statusNote && `${t.status === 'blocked' ? 'Blocked by' : 'Waiting on'}: ${t.statusNote}`, t.notes, 'From FocusForge']
  return parts.filter(Boolean).join('\n\n')
}

/** Opens Google Calendar with a 15-minute event pre-filled. No API access needed. */
export function googleCalendarUrl(t: Task): string | null {
  if (!t.remindAt) return null
  const end = new Date(Date.parse(t.remindAt) + 15 * 60_000).toISOString()
  const q = new URLSearchParams({ action: 'TEMPLATE', text: reminderMessage(t).title.replace('⏰ ', '') + ': ' + t.title, dates: `${calStamp(t.remindAt)}/${calStamp(end)}`, details: eventDetails(t) })
  return `https://calendar.google.com/calendar/render?${q.toString()}`
}

const icsEscape = (s: string): string => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')

/** One event with an alarm at the reminder time – for Outlook, Apple Calendar etc. */
export function reminderICS(t: Task): string | null {
  if (!t.remindAt) return null
  const end = new Date(Date.parse(t.remindAt) + 15 * 60_000).toISOString()
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FocusForge//Reminders//EN',
    'BEGIN:VEVENT',
    `UID:reminder-${t.id}@focusforge`,
    `DTSTAMP:${calStamp(new Date().toISOString())}`,
    `DTSTART:${calStamp(t.remindAt)}`,
    `DTEND:${calStamp(end)}`,
    `SUMMARY:${icsEscape(reminderMessage(t).title.replace('⏰ ', '') + ': ' + t.title)}`,
    `DESCRIPTION:${icsEscape(eventDetails(t))}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsEscape(t.title)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    ''
  ].join('\r\n')
}
