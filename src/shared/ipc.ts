/**
 * The typed contract between the main process and renderer windows.
 *
 * `FocusForgeApi` is exactly what the preload script exposes as `window.api`.
 * Channel names live in one place (`IPC`) so main and preload can't drift.
 */
import type { Action } from './actions'
import type { TimerCommand } from './timer/engine'
import type { AppData, ID, PhaseCompletedEvent, TimerState } from './types'

export const IPC = {
  getData: 'data:get',
  dispatch: 'data:dispatch',
  dataChanged: 'data:changed',
  getTimer: 'timer:get',
  timerCommand: 'timer:command',
  timerChanged: 'timer:changed',
  phaseCompleted: 'timer:phase-completed',
  openMain: 'window:open-main',
  toggleWidget: 'window:toggle-widget',
  setWidgetHeight: 'widget:set-height',
  navigate: 'window:navigate',
  exportData: 'io:export',
  importData: 'io:import',
  listSyncProviders: 'sync:list',
  runSync: 'sync:run'
} as const

export type ExportFormat = 'json' | 'csv' | 'ics'

export interface SyncProviderInfo {
  id: string
  name: string
  description: string
  /** `false` means the provider needs configuration first (see docs/SYNC.md). */
  ready: boolean
  direction: 'export' | 'import' | 'two-way'
}

export interface FocusForgeApi {
  getData(): Promise<AppData>
  /** Apply an action. Resolves with the id of anything the action created. */
  dispatch(action: Action): Promise<ID | undefined>
  onDataChanged(cb: (data: AppData) => void): () => void

  getTimer(): Promise<TimerState>
  timer(cmd: TimerCommand): Promise<TimerState>
  onTimerChanged(cb: (state: TimerState) => void): () => void
  onPhaseCompleted(cb: (e: PhaseCompletedEvent) => void): () => void

  /** Show the main window, optionally at a route such as `#/timer`. */
  openMain(route?: string): void
  toggleWidget(): void
  /** The widget resizes itself when its dropdown opens/closes. */
  setWidgetHeight(height: number): void
  onNavigate(cb: (route: string) => void): () => void

  exportData(format: ExportFormat): Promise<string | null>
  importData(): Promise<boolean>
  listSyncProviders(): Promise<SyncProviderInfo[]>
  runSync(providerId: string): Promise<string>

  /** `process.platform` of the host, e.g. 'win32'. */
  platform: string
}
