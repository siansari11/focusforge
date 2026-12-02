import { useEffect, useState } from 'react'
import { todayISO } from '@shared/dates'
import { remainingAt } from '@shared/timer/engine'
import type { ThemePreference, TimerState } from '@shared/types'

/** Today's date; re-renders shortly after midnight. */
export function useToday(): string {
  const [today, setToday] = useState(todayISO())
  useEffect(() => {
    const id = setInterval(() => setToday(todayISO()), 30_000)
    return () => clearInterval(id)
  }, [])
  return today
}

/** Smoothly ticking remaining ms for a timer snapshot. */
export function useRemaining(timer: TimerState | null): number {
  const [, setNow] = useState(0)
  useEffect(() => {
    if (timer?.status !== 'running') return
    const id = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(id)
  }, [timer?.status, timer?.endsAt])
  return timer ? remainingAt(timer, Date.now()) : 0
}

/** Resolve the theme preference and stamp it on `<html data-theme>`. */
export function useApplyTheme(pref: ThemePreference | undefined): 'light' | 'dark' {
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const on = (e: MediaQueryListEvent): void => setSystemDark(e.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const resolved = pref === 'light' || pref === 'dark' ? pref : systemDark ? 'dark' : 'light'
  useEffect(() => {
    document.documentElement.dataset.theme = resolved
  }, [resolved])
  return resolved
}
