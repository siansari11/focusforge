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
  /** Task open in the detail panel. */
  selectedTaskId: ID | null
  select: (id: ID | null) => void
}

export const useApp = create<AppState>((set) => ({
  data: null,
  timer: null,
  cloud: null,
  selectedTaskId: null,
  select: (id) => set({ selectedTaskId: id })
}))

/** Write path – every data change goes through the main-process reducer. */
export const dispatch = (action: Action): Promise<ID | undefined> => window.api.dispatch(action)
export const timerCommand = (cmd: TimerCommand): Promise<TimerState> => window.api.timer(cmd)

let started = false
/** Load the initial snapshot and keep it live. Call once per window. */
export async function connectStore(): Promise<void> {
  if (started) return
  started = true
  window.api.onDataChanged((data) => useApp.setState({ data }))
  window.api.onTimerChanged((timer) => useApp.setState({ timer }))
  window.api.cloud.onStatus((cloud) => useApp.setState({ cloud }))
  const [data, timer, cloud] = await Promise.all([window.api.getData(), window.api.getTimer(), window.api.cloud.status()])
  useApp.setState({ data, timer, cloud })
}

/** For components that only render after the store connected. */
export function useData(): AppData {
  const data = useApp((s) => s.data)
  if (!data) throw new Error('useData() called before the store connected')
  return data
}
