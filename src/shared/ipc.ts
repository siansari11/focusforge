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
  cloudSyncNow: 'cloud:sync-now',
  setupImportGoogleClient: 'setup:import-google-client',
  setupReadClipboard: 'setup:read-clipboard',
  extStatus: 'setup:extension-status',
  extSetClientId: 'setup:extension-set-client-id',
  extImportClient: 'setup:extension-import-client',
  extPrepare: 'setup:extension-prepare',
  extOpenChrome: 'setup:extension-open-chrome',
  extShowFolder: 'setup:extension-show-folder'
} as const

/** State of Google account sync, for the Settings UI and the sync badge. */
/** Feature: Microsoft sync – which online account stores the sync file. */
export type CloudProviderId = 'google' | 'microsoft'
export interface CloudProviderInfo {
  id: CloudProviderId
  name: string
  /** False when this build has no client id for the provider (its button is hidden). */
  configured: boolean
}

export interface CloudStatus extends SyncStatus {
  /** False until Google OAuth credentials are available on this host. */
  configured: boolean
  /** What the user still needs to do to enable sync, if anything. */
  setupHint: string | null
  /** Google Cloud project of the configured client (for deep links), if known. */
  projectId?: string | null
  /** Client id in use (never the secret), for display. */
  clientId?: string | null
  /** Signed-in provider (web app); desktop and extension always use Google. */
  provider?: CloudProviderId | null
  /** Sign-in options this host offers. Absent = Google only. */
  providers?: CloudProviderInfo[]
}

/** Chrome extension as prepared by the desktop app for "Load unpacked". */
export interface ExtensionSetupStatus {
  /** The installer shipped an extension build. */
  available: boolean
  /** Folder to pick in chrome://extensions → Load unpacked. */
  folder: string
  prepared: boolean
  clientId: string | null
  extensionId: string
  chromeFound: boolean
}

export interface ImportResult<T> {
  ok: boolean
  result?: T
  error?: string
}

/** Desktop-only helpers used by the setup wizard and Settings. */
export interface DesktopSetupApi {
  /** Pick the downloaded "Desktop app" client JSON and store it. */
  importGoogleClientFile(): Promise<ImportResult<CloudStatus>>
  readClipboardText(): Promise<string>
  extensionStatus(): Promise<ExtensionSetupStatus>
  /** Writes the Chrome-extension client id into the prepared extension. */
  setExtensionClientId(clientId: string | null): Promise<ExtensionSetupStatus>
  importExtensionClientFile(): Promise<ImportResult<ExtensionSetupStatus>>
  /** (Re)copy the bundled extension into a stable folder. */
  prepareExtension(): Promise<ExtensionSetupStatus>
  /** Open chrome://extensions in Google Chrome. Returns false if Chrome wasn't found. */
  openChromeExtensions(): Promise<boolean>
  showExtensionFolder(): Promise<void>
}

export interface CloudApi {
  status(): Promise<CloudStatus>
  signIn(provider?: CloudProviderId): Promise<CloudStatus>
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
  /** Present on desktop only. */
  setup?: DesktopSetupApi

  /** Which shell is hosting the UI – features like the floating widget window are desktop-only. */
  host: 'desktop' | 'extension' | 'web'
  /** `process.platform` of the host, e.g. 'win32' (or 'web'). */
  platform: string
}
