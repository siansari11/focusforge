/**
 * Serialisers for backups and interoperability:
 *  - JSON  : full-fidelity backup (re-importable)
 *  - CSV   : tasks for spreadsheets
 *  - ICS   : tasks with dates as calendar events, importable into Outlook,
 *            Google Calendar, Apple Calendar … (one-way calendar sync)
 */
import { addDays } from './dates'
import type { AppData } from './types'

export function toJSON(data: AppData): string {
  return JSON.stringify(data, null, 2)
}

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCSV(data: AppData): string {
  const projects = new Map(data.projects.map((p) => [p.id, p.name]))
  const tags = new Map(data.tags.map((t) => [t.id, t.name]))
  const titles = new Map(data.tasks.map((t) => [t.id, t.title]))
  const header = [
    'id', 'title', 'project', 'parent', 'status', 'priority', 'context', 'tags',
    'plannedFor', 'startDate', 'dueDate', 'someday', 'estimatedPomodoros',
    'completedPomodoros', 'focusMinutes', 'completedAt', 'notes'
  ]
  const rows = data.tasks.map((t) => [
    t.id, t.title, t.projectId ? projects.get(t.projectId) : 'Inbox', t.parentId ? titles.get(t.parentId) : '',
    t.status, t.priority, t.context, t.tagIds.map((id) => tags.get(id)).join('; '),
    t.plannedFor, t.startDate, t.dueDate, t.someday, t.estimatedPomodoros,
    t.completedPomodoros, Math.round(t.focusSeconds / 60), t.completedAt, t.notes
  ])
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n')
}

function icsEscape(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

const icsDate = (d: string): string => d.replace(/-/g, '')

/** Fold lines longer than 75 octets as required by RFC 5545. */
function fold(line: string): string {
  const out: string[] = []
  let rest = line
  while (rest.length > 74) {
    out.push(rest.slice(0, 74))
    rest = ' ' + rest.slice(74)
  }
  out.push(rest)
  return out.join('\r\n')
}

export function toICS(data: AppData, now: Date = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const projects = new Map(data.projects.map((p) => [p.id, p.name]))
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FocusForge//Tasks//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:FocusForge']
  for (const t of data.tasks) {
    const day = t.dueDate ?? t.plannedFor
    if (!day || t.status === 'done') continue
    const project = t.projectId ? projects.get(t.projectId) : undefined
    lines.push(
      'BEGIN:VEVENT',
      `UID:${t.id}@focusforge`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDate(day)}`,
      `DTEND;VALUE=DATE:${icsDate(addDays(day, 1))}`,
      fold(`SUMMARY:${icsEscape((t.dueDate ? '⏰ ' : '') + t.title)}`),
      fold(`DESCRIPTION:${icsEscape([project ? `Project: ${project}` : '', `Pomodoros: ${t.completedPomodoros}/${t.estimatedPomodoros}`, t.notes].filter(Boolean).join('\n'))}`),
      'END:VEVENT'
    )
  }
  lines.push('END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}
