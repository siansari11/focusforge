/**
 * Messages between extension pages (popup widget, full-app tab) and the
 * background service worker – the browser equivalent of Electron IPC.
 */
import type { Action } from '@shared/actions'
import type { CloudStatus } from '@shared/ipc'
import type { TimerCommand } from '@shared/timer/engine'
import type { AppData, PhaseCompletedEvent, TimerState } from '@shared/types'

export const PORT_NAME = 'focusforge'

export interface Methods {
  getData: { args: []; result: AppData }
  dispatch: { args: [Action]; result: string | undefined }
  getTimer: { args: []; result: TimerState }
  timer: { args: [TimerCommand]; result: TimerState }
  /** A page's countdown reached zero – advance without waiting for the alarm. */
  tick: { args: []; result: TimerState }
  cloudStatus: { args: []; result: CloudStatus }
  cloudSignIn: { args: []; result: CloudStatus }
  cloudSignOut: { args: []; result: CloudStatus }
  cloudSyncNow: { args: []; result: CloudStatus }
}

export type MethodName = keyof Methods

export interface Request<M extends MethodName = MethodName> {
  id: number
  method: M
  args: Methods[M]['args']
}

export type Response = { id: number; result: unknown } | { id: number; error: string }

/** Pushed from the worker to every open page. */
export interface EventPayloads {
  data: AppData
  timer: TimerState
  phase: PhaseCompletedEvent
  cloud: CloudStatus
}
export type EventName = keyof EventPayloads
export type BroadcastEvent = { [E in EventName]: { event: E; payload: EventPayloads[E] } }[EventName]
