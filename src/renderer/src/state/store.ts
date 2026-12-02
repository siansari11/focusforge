/**
 * Renderer-side state. A thin mirror of the main process: it holds the latest
 * `AppData` + `TimerState` snapshots and forwards writes back over IPC.
 * Components select slices with `useApp(s => …)`.
 */
import { create } from 'zustand'
import type { Action } from '@shared/actions'
import type { CloudStatus } from '@shared/ipc'
import type { TimerCommand } from '@shared/timer/engine'
import type { AppData, ID, TimerState } from '@shared/types'

interface AppState {
  data: AppData | null
  timer: TimerState | null
  /** Google account sync status. */
  cloud: CloudStatus | null
  /** Set when the window could not connect to the app's background process. */
  loadError: string | null
  /** Task open in the detail panel. */
  selectedTaskId: ID | null
  select: (id: ID | null) => void
}

export const useApp = create<AppState>((set) => ({
  data: null,
  timer: null,
  cloud: null,
  loadError: null,
  selectedTaskId: null,
  select: (id) => set({ selectedTaskId: id })
}))

/** Write path – every data change goes through the main-process reducer. */
export const dispatch = (action: Action): Promise<ID | undefined> => window.api.dispatch(action)
export const timerCommand = (cmd: TimerCommand): Promise<TimerState> => window.api.timer(cmd)

const CONNECT_TIMEOUT_MS = 15_000

function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  return Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`${what} did not respond`)), ms))])
}

let started = false
/**
 * Load the initial snapshot and keep it live. Call once per window.
 * Never leaves the UI stuck on "Loading…": failures become `loadError`.
 * Cloud status is optional – sync problems must not block the app.
 */
export async function connectStore(): Promise<void> {
  if (started) return
  started = true
  try {
    const api = window.api
    if (!api?.getData) throw new Error('The app bridge is missing (preload script did not load).')
    api.onDataChanged((data) => useApp.setState({ data }))
    api.onTimerChanged((timer) => useApp.setState({ timer }))
    api.cloud?.onStatus?.((cloud) => useApp.setState({ cloud }))
    const [data, timer] = await withTimeout(Promise.all([api.getData(), api.getTimer()]), CONNECT_TIMEOUT_MS, 'The FocusForge background process')
    useApp.setState({ data, timer, loadError: null })
    void api.cloud
      ?.status?.()
      .then((cloud) => useApp.setState({ cloud }))
      .catch((err) => console.warn('[sync] status unavailable', err))
  } catch (err) {
    console.error('[store] could not connect', err)
    useApp.setState({ loadError: err instanceof Error ? err.message : String(err) })
  }
}

/** For components that only render after the store connected. */
export function useData(): AppData {
  const data = useApp((s) => s.data)
  if (!data) throw new Error('useData() called before the store connected')
  return data
}
