/**
 * Platform-neutral single source of truth: reduce actions, notify listeners.
 * Persistence is injected, so the same class backs the Electron main process
 * (JSON file) and the Chrome extension service worker (chrome.storage).
 */
import { reduce, type Action } from '../actions'
import type { AppData, ID } from '../types'

/** `local` = the user edited something here; `sync` = merged from the cloud. */
export type ChangeSource = 'local' | 'sync'
export type ChangeListener = (data: AppData, source: ChangeSource, action: Action | null) => void

export interface AppStoreOptions {
  initial: AppData
  persist: (data: AppData) => void
  newId: () => string
  now?: () => string
}

export class AppStore {
  private data: AppData
  private listeners = new Set<ChangeListener>()

  constructor(private readonly opts: AppStoreOptions) {
    this.data = opts.initial
  }

  get(): AppData {
    return this.data
  }

  subscribe(listener: ChangeListener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  dispatch(action: Action): ID | undefined {
    const { data, createdId } = reduce(this.data, action, { now: this.opts.now?.() ?? new Date().toISOString(), newId: this.opts.newId })
    if (data !== this.data) this.commit(data, 'local', action)
    return createdId
  }

  /** Replace everything with merged cloud data (not a local edit). */
  applyRemote(data: AppData): void {
    this.commit(data, 'sync', null)
  }

  private commit(data: AppData, source: ChangeSource, action: Action | null): void {
    this.data = data
    this.opts.persist(data)
    for (const l of this.listeners) l(data, source, action)
  }
}
