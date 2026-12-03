/**
 * Small, dependency-free date helpers. All "day" math is done in local time
 * on `YYYY-MM-DD` strings so that a task due "today" means today on the
 * user's wall clock, regardless of time zone.
 */
import type { ISODate } from './types'

const pad = (n: number): string => String(n).padStart(2, '0')

/** Local calendar day of a Date as `YYYY-MM-DD`. */
export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Parse `YYYY-MM-DD` as local midnight. */
export function parseISODate(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1)
}

export function todayISO(now: Date = new Date()): ISODate {
  return toISODate(now)
}

export function addDays(day: ISODate, n: number): ISODate {
  const d = parseISODate(day)
  d.setDate(d.getDate() + n)
  return toISODate(d)
}

/** Whole days from `a` to `b` (b - a). */
export function diffDays(a: ISODate, b: ISODate): number {
  const ms = parseISODate(b).getTime() - parseISODate(a).getTime()
  return Math.round(ms / 86_400_000)
}

export function minDate(a: ISODate, b: ISODate): ISODate {
  return a < b ? a : b
}

export function maxDate(a: ISODate, b: ISODate): ISODate {
  return a > b ? a : b
}

/** Calendar day of an ISO timestamp, in local time. */
export function dayOf(isoDateTime: string): ISODate {
  return toISODate(new Date(isoDateTime))
}

let dateLocale: string | undefined
/** Language of formatted dates (feature: language). `undefined` = the system's. */
export function setDateLocale(locale: string | undefined): void {
  dateLocale = locale
}
export function getDateLocale(): string | undefined {
  return dateLocale
}

export function formatDay(day: ISODate, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }): string {
  return parseISODate(day).toLocaleDateString(dateLocale, opts)
}

/** `mm:ss` for a millisecond count (rounds up so 0.2s shows as 00:01). */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`
}

/** Human duration, e.g. `1h 25m` or `12m`. */
export function formatDuration(seconds: number): string {
  const m = Math.round(seconds / 60)
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  const rest = m % 60
  return rest ? `${h}h ${rest}m` : `${h}h`
}
