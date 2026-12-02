/**
 * The typed contract between the main process and renderer windows.
 *
 * `FocusForgeApi` is exactly what the preload script exposes as `window.api`.
 * Channel names live in one place (`IPC`) so main and preload can't drift.
 */
import type { Action } from './actions'
import type { TimerCommand } from './timer/engine'
import type { SyncStatus } from './sync/engine'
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
  runSync: 'sync:run',
  cloudStatus: 'cloud:status',
  cloudStatusChanged: 'cloud:status-changed',
  cloudConfigure: 'cloud:configure',
  cloudSignIn: 'cloud:sign-in',
  cloudSignOut: 'cloud:sign-out',
  cloudSyncNow: 'cloud:sync-now'
} as const

/** State of Google account sync, for the Settings UI and the sync badge. */
export interface CloudStatus extends SyncStatus {
  /** False until Google OAuth credentials are available on this host. */
  configured: boolean
  /** What the user still needs to do to enable sync, if anything. */
  setupHint: string | null
}

export interface CloudApi {
  status(): Promise<CloudStatus>
  signIn(): Promise<CloudStatus>
  /** Pushes pending edits first, then disconnects. */
  signOut(): Promise<CloudStatus>
  syncNow(): Promise<CloudStatus>
  /** Desktop only: store the "Desktop app" OAuth client from Google Cloud Console. */
  configure?(cfg: { clientId: string; clientSecret: string }): Promise<CloudStatus>
  onStatus(cb: (status: CloudStatus) => void): () => void
}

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

  /** Google account sync (Drive app-data file). */
  cloud: CloudApi

  /** Which shell is hosting the UI – features like the floating widget window are desktop-only. */
  host: 'desktop' | 'extension'
  /** `process.platform` of the host, e.g. 'win32' (or 'web'). */
  platform: string
}
