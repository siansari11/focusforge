/**
 * Desktop side of Google account sync: wires the shared {@link SyncEngine} to
 * the desktop store, Google sign-in and timers.
 *
 *  - local edit          → engine.markDirty() (persisted immediately)
 *  - every 5 minutes     → engine.syncIfDirty()   (no changes = no upload)
 *  - app start           → engine.recover()       (pushes edits from a crash)
 *  - window focused      → cheap check for changes from other devices (≤1/min)
 *  - quit / sign-out     → engine.flush()
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { CloudStatus } from '@shared/ipc'
import { DriveAppDataStore, fetchGoogleEmail, type RemoteStore } from '@shared/sync/drive'
import { SYNC_INTERVAL_MS, SyncEngine, type PersistedSyncState } from '@shared/sync/engine'
import { writeFileAtomic, type DataStore } from '../store'
import { GoogleAuth, type GoogleClientConfig } from './googleAuth'

const FOCUS_PULL_THROTTLE_MS = 60_000

export class DesktopCloudSync {
  readonly auth: GoogleAuth
  private readonly engine: SyncEngine
  private remote: RemoteStore | null = null
  private interval: NodeJS.Timeout | null = null
  private lastFocusPull = 0
  private lastStatus: CloudStatus | null = null

  constructor(
    store: DataStore,
    dir: string,
    private readonly onStatus: (status: CloudStatus) => void
  ) {
    this.auth = new GoogleAuth(dir)
    const stateFile = path.join(dir, 'sync-state.json')
    if (this.auth.isSignedIn()) this.remote = this.makeRemote()
    this.engine = new SyncEngine({
      host: { get: () => store.get(), applyRemote: (d) => store.applyRemote(d) },
      storage: {
        load: async () => {
          try {
            return JSON.parse(fs.readFileSync(stateFile, 'utf8')) as PersistedSyncState
          } catch {
            return null
          }
        },
        // Synchronous write: the dirty flag must hit the disk before a crash can.
        save: async (state) => writeFileAtomic(stateFile, JSON.stringify(state))
      },
      // A revoked/expired Google consent counts as signed out.
      remote: () => (this.auth.isSignedIn() ? this.remote : null),
      device: `Desktop (${os.hostname()})`,
      onStatus: (s) => {
        this.lastStatus = { ...s, ...this.clientInfo() }
        this.onStatus(this.lastStatus)
      }
    })
    store.subscribe((_data, source) => {
      if (source === 'local') this.engine.markDirty()
    })
  }

  /** Begin the 5-minute sync windows and recover from any abrupt exit. */
  start(): void {
    const schedule = (): void => this.engine.setNextSyncAt(this.remote ? new Date(Date.now() + SYNC_INTERVAL_MS) : null)
    this.interval = setInterval(() => {
      void this.engine.syncIfDirty()
      schedule()
    }, SYNC_INTERVAL_MS)
    schedule()
    if (this.remote) void this.engine.recover()
  }

  stop(): void {
    if (this.interval) clearInterval(this.interval)
  }

  status(): CloudStatus {
    return { ...(this.lastStatus ?? this.engine.status()), ...this.clientInfo() }
  }

  /** True when quitting now would leave edits only on this computer. */
  needsFlush(): boolean {
    const s = this.engine.status()
    return s.signedIn && s.dirty
  }

  flush(timeoutMs?: number): Promise<boolean> {
    return this.engine.flush(timeoutMs)
  }

  /**
   * Store (or replace) the Google OAuth client. Changing to a different
   * client signs out first, because tokens belong to one client.
   */
  async configure(cfg: GoogleClientConfig): Promise<CloudStatus> {
    const current = this.auth.config()
    if (current && current.clientId !== cfg.clientId.trim() && this.auth.isSignedIn()) await this.signOut()
    this.auth.setConfig(cfg)
    this.onStatus(this.status())
    return this.status()
  }

  async signIn(): Promise<CloudStatus> {
    try {
      await this.auth.signIn()
      this.remote = this.makeRemote()
      this.engine.setAccount(await fetchGoogleEmail((o) => this.auth.accessToken(o)).catch(() => null))
      this.engine.setNextSyncAt(new Date(Date.now() + SYNC_INTERVAL_MS))
      await this.engine.syncNow()
    } catch (err) {
      this.onStatus({ ...this.status(), lastError: err instanceof Error ? err.message : String(err) })
      throw err
    }
    return this.status()
  }

  async signOut(): Promise<CloudStatus> {
    // Push the last edits before disconnecting.
    await this.engine.flush()
    this.remote = null
    await this.auth.signOut()
    await this.engine.resetRemote()
    this.engine.setNextSyncAt(null)
    return this.status()
  }

  async syncNow(): Promise<CloudStatus> {
    await this.engine.syncNow()
    return this.status()
  }

  /** Called when a window gains focus: pick up edits made in the browser. */
  onFocus(): void {
    if (!this.remote || Date.now() - this.lastFocusPull < FOCUS_PULL_THROTTLE_MS) return
    this.lastFocusPull = Date.now()
    void this.engine.syncNow()
  }

  private makeRemote(): RemoteStore {
    return new DriveAppDataStore((o) => this.auth.accessToken(o))
  }

  private clientInfo(): Pick<CloudStatus, 'configured' | 'setupHint' | 'projectId' | 'clientId'> {
    const cfg = this.auth.config()
    return { configured: cfg !== null, setupHint: this.setupHint(), projectId: cfg?.projectId ?? null, clientId: cfg?.clientId ?? null }
  }

  private setupHint(): string | null {
    return this.auth.config() ? null : 'Connect a Google Cloud "Desktop app" client – the setup wizard walks you through it.'
  }
}
