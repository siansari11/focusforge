/**
 * Feature: private projects.
 *
 * Projects marked "private" have their task titles and notes hidden after
 * Settings → Privacy → minutes without any activity (mouse, keyboard, touch).
 * Click "Show" to see them again. Nothing is encrypted – it is a screen
 * privacy guard for when someone else may look at your screen.
 */
import { useEffect, useSyncExternalStore } from 'react'
import type { AppData, Task } from '@shared/types'
import { Icon } from '../../components/Icon'
import { useApp, useData } from '../../state/store'
import { tr } from '../i18n'

let locked = false
const listeners = new Set<() => void>()
const setLocked = (v: boolean): void => {
  if (locked === v) return
  locked = v
  listeners.forEach((l) => l())
}

export function usePrivacyLocked(): boolean {
  return useSyncExternalStore(
    (cb) => (listeners.add(cb), () => void listeners.delete(cb)),
    () => locked
  )
}

export function isPrivateTask(data: AppData, t: Task): boolean {
  return !!t.projectId && !!data.projects.find((p) => p.id === t.projectId)?.private
}

/** What to show as the title: the real one, or a lock while private projects are hidden. */
export function useMaskedTitle(): (t: Task) => string {
  const data = useData()
  const hidden = usePrivacyLocked()
  return (t) => (hidden && isPrivateTask(data, t) ? `🔒 ${tr('Private task')}` : t.title)
}

export function useIsHidden(): (t: Task) => boolean {
  const data = useData()
  const hidden = usePrivacyLocked()
  return (t) => hidden && isPrivateTask(data, t)
}

/** Watches for inactivity and shows the "Show private tasks" bar. Mounted once in App. */
export function PrivacyGuard() {
  const data = useData()
  const hidden = usePrivacyLocked()
  const selectedId = useApp((s) => s.selectedTaskId)
  const select = useApp((s) => s.select)
  const anyPrivate = data.projects.some((p) => p.private && !p.archived)
  const minutes = Math.max(1, data.settings.privacyMinutes ?? 5)

  useEffect(() => {
    if (!anyPrivate) return setLocked(false)
    let timer = window.setTimeout(() => setLocked(true), minutes * 60_000)
    const activity = (): void => {
      if (locked) return // stays hidden until "Show" is pressed
      clearTimeout(timer)
      timer = window.setTimeout(() => setLocked(true), minutes * 60_000)
    }
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const
    events.forEach((e) => window.addEventListener(e, activity, { passive: true }))
    return () => {
      clearTimeout(timer)
      events.forEach((e) => window.removeEventListener(e, activity))
    }
  }, [anyPrivate, minutes])

  // Close an open private task when the screen locks.
  useEffect(() => {
    if (!hidden || !selectedId) return
    const t = data.tasks.find((x) => x.id === selectedId)
    if (t && isPrivateTask(data, t)) select(null)
  }, [hidden, selectedId, data, select])

  if (!hidden || !anyPrivate) return null
  return (
    <div className="privacy-bar" role="status">
      <Icon name="lock" size={15} />
      <span>{tr('Private projects are hidden because nothing happened for {n} min.', { n: minutes })}</span>
      <button className="btn small primary" onClick={() => setLocked(false)}>
        {tr('Show')}
      </button>
    </div>
  )
}
