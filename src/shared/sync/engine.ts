/**
 * Cloud sync engine – platform-neutral (desktop main process and Chrome
 * extension service worker both run this exact code).
 *
 * Behaviour
 *  - Every local edit marks the workspace *dirty*. The dirty flag is written to
 *    durable storage immediately, so it survives crashes, killed processes and
 *    closed browsers.
 *  - The host calls {@link SyncEngine.syncIfDirty} every 5 minutes (the "sync
 *    window"). Nothing is uploaded if nothing changed.
 *  - On start-up the host calls {@link SyncEngine.recover}: if the previous
 *    session ended with unsynced edits (crash, power loss, killed app, browser
 *    closed) they are pushed first; otherwise the cloud copy is pulled.
 *  - On quit / sign-out the host calls {@link SyncEngine.flush}.
 *  - A sync is always pull → merge → push, so edits made on another device
 *    in the meantime are never overwritten (see merge.ts).
 */
import { migrate } from '../migrations'
import type { AppData } from '../types'
import type { RemoteStore } from './drive'
import { mergeData, syncFingerprint } from './merge'

export const SYNC_INTERVAL_MS = 5 * 60_000

/** Wrapper written to the cloud file. */
export interface SyncFile {
  format: 'focusforge-sync'
  v: 1
  savedAt: string
  device: string
  data: AppData
}

export function serializeSyncFile(data: AppData, device: string, now = new Date()): string {
  const file: SyncFile = { format: 'focusforge-sync', v: 1, savedAt: now.toISOString(), device, data }
  return JSON.stringify(file) // compact – no whitespace
}

export function parseSyncFile(text: string): AppData {
  const raw = JSON.parse(text) as Partial<SyncFile> & Record<string, unknown>
  return migrate(raw.format === 'focusforge-sync' ? raw.data : raw)
}

/** What the engine needs from the app it syncs. */
export interface SyncHost {
  get(): AppData
  /** Replace local data with a merge result. Must NOT count as a local edit. */
  applyRemote(data: AppData): void
}

/** Durable key-value storage for the engine's own bookkeeping. */
export interface SyncStateStorage {
  load(): Promise<Partial<PersistedSyncState> | null>
  save(state: PersistedSyncState): Promise<void>
}

export interface PersistedSyncState {
  /** Local edits not yet in the cloud file. */
  dirty: boolean
  dirtySince: string | null
  lastSyncAt: string | null
  /** Drive `version` of the file as of our last sync. */
  lastRemoteVersion: string | null
  lastError: string | null
  /** Signed-in account, for display. */
  email: string | null
}

export interface SyncStatus extends PersistedSyncState {
  signedIn: boolean
  syncing: boolean
  nextSyncAt: string | null
  /** Size of the cloud file in bytes (last known). */
  remoteBytes: number | null
}

const INITIAL: PersistedSyncState = { dirty: false, dirtySince: null, lastSyncAt: null, lastRemoteVersion: null, lastError: null, email: null }

export interface SyncEngineOptions {
  host: SyncHost
  storage: SyncStateStorage
  /** The cloud store, or null while signed out. */
  remote: () => RemoteStore | null
  /** Shown in the file's metadata, e.g. "Desktop (win32)". */
  device: string
  onStatus?: (status: SyncStatus) => void
  now?: () => Date
}

export class SyncEngine {
  private state: PersistedSyncState = { ...INITIAL }
  private syncing = false
  private applyingRemote = false
  private editCounter = 0
  private nextSyncAt: string | null = null
  private remoteBytes: number | null = null
  private queue: Promise<void> = Promise.resolve()
  private ready: Promise<void>

  constructor(private readonly opts: SyncEngineOptions) {
    this.ready = opts.storage.load().then((saved) => {
      // Edits may already have happened while loading – never lose that flag.
      const pendingNow = this.state.dirty
      this.state = { ...INITIAL, ...(saved ?? {}) }
      if (pendingNow && !this.state.dirty) {
        this.state = { ...this.state, dirty: true, dirtySince: this.now.toISOString() }
        void this.persist()
      }
      this.emit()
    })
  }

  private get now(): Date {
    return this.opts.now?.() ?? new Date()
  }

  whenReady(): Promise<void> {
    return this.ready
  }

  status(): SyncStatus {
    return { ...this.state, signedIn: this.opts.remote() !== null, syncing: this.syncing, nextSyncAt: this.nextSyncAt, remoteBytes: this.remoteBytes }
  }

  /** Host reports when its next 5-minute window is (for the UI only). */
  setNextSyncAt(at: Date | null): void {
    this.nextSyncAt = at ? at.toISOString() : null
    this.emit()
  }

  /**
   * Call on every local data change. Persists the dirty flag right away so an
   * abrupt exit can be recovered on next start.
   */
  markDirty(): void {
    if (this.applyingRemote) return
    this.editCounter += 1
    if (!this.state.dirty) {
      this.state = { ...this.state, dirty: true, dirtySince: this.now.toISOString() }
      void this.persist()
      this.emit()
    }
  }

  setAccount(email: string | null): void {
    this.state = { ...this.state, email }
    void this.persist()
    this.emit()
  }

  /** Forget the remote file (on sign-out) but keep pending-edit knowledge. */
  async resetRemote(): Promise<void> {
    await this.ready
    this.state = { ...this.state, lastRemoteVersion: null, email: null, lastError: null }
    this.remoteBytes = null
    await this.persist()
    this.emit()
  }

  /** The 5-minute window: sync only if something changed locally. */
  syncIfDirty(): Promise<void> {
    return this.state.dirty ? this.syncNow() : Promise.resolve()
  }

  /** Start-up: push edits left over from an abrupt exit, else pull. */
  async recover(): Promise<void> {
    await this.ready
    return this.syncNow()
  }

  /** Quit / sign-out: push pending edits, giving up after `timeoutMs`. */
  async flush(timeoutMs = 10_000): Promise<boolean> {
    await this.ready
    if (!this.state.dirty || !this.opts.remote()) return true
    const done = this.syncNow().then(() => !this.state.dirty)
    const timeout = new Promise<boolean>((r) => setTimeout(() => r(false), timeoutMs))
    return Promise.race([done, timeout])
  }

  /** Pull → merge → push. Calls are serialised. */
  syncNow(): Promise<void> {
    this.queue = this.queue.then(() => this.run()).catch(() => undefined)
    return this.queue
  }

  /* ------------------------------------------------------------------- */

  private async run(): Promise<void> {
    await this.ready
    const remote = this.opts.remote()
    if (!remote) return
    this.syncing = true
    this.emit()
    try {
      const editsAtStart = this.editCounter
      const info = await remote.head()
      let remoteFingerprint: string | null = null

      if (info && info.version !== this.state.lastRemoteVersion) {
        const remoteData = parseSyncFile(await remote.download(info))
        remoteFingerprint = syncFingerprint(remoteData)
        // Merge against the *current* local data (it may have changed while downloading).
        const local = this.opts.host.get()
        const merged = mergeData(local, remoteData, this.now)
        if (syncFingerprint(merged) !== syncFingerprint(local)) {
          this.applyingRemote = true
          try {
            this.opts.host.applyRemote(merged)
          } finally {
            this.applyingRemote = false
          }
        }
      }

      const current = this.opts.host.get()
      const remoteIsBehind = remoteFingerprint !== null && remoteFingerprint !== syncFingerprint(current)
      if (!info || this.state.dirty || remoteIsBehind) {
        const uploaded = await remote.upload(serializeSyncFile(current, this.opts.device, this.now), info)
        this.remoteBytes = uploaded.size
        const editedDuringUpload = this.editCounter !== editsAtStart
        this.state = {
          ...this.state,
          lastRemoteVersion: uploaded.version,
          dirty: editedDuringUpload,
          dirtySince: editedDuringUpload ? this.state.dirtySince : null
        }
      } else if (info) {
        this.remoteBytes = info.size
        this.state = { ...this.state, lastRemoteVersion: info.version }
      }
      this.state = { ...this.state, lastSyncAt: this.now.toISOString(), lastError: null }
    } catch (err) {
      this.state = { ...this.state, lastError: err instanceof Error ? err.message : String(err) }
    } finally {
      this.syncing = false
      await this.persist()
      this.emit()
    }
  }

  private persist(): Promise<void> {
    return this.opts.storage.save(this.state).catch(() => undefined)
  }

  private emit(): void {
    this.opts.onStatus?.(this.status())
  }
}
