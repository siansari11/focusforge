/**
 * The single source of truth for persisted data, living in the main process.
 *
 *  ┌──────────┐ dispatch(action) ┌───────────┐ save (debounced) ┌────────────┐
 *  │ renderer │ ───────────────▶ │ DataStore │ ───────────────▶ │ Repository │
 *  └──────────┘ ◀─── 'changed' ─ └───────────┘                  └────────────┘
 *
 * Storage is behind the {@link Repository} interface, so swapping the JSON
 * file for SQLite, IndexedDB or a cloud backend touches only this file.
 */
import { EventEmitter } from 'node:events'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { reduce, type Action } from '@shared/actions'
import { emptyData } from '@shared/defaults'
import { migrate } from '@shared/migrations'
import type { AppData, ID } from '@shared/types'

export interface Repository {
  load(): AppData
  save(data: AppData): void
}

/** Stores everything in one human-readable JSON file with atomic writes. */
export class JsonFileRepository implements Repository {
  constructor(private readonly file: string) {}

  load(): AppData {
    if (!fs.existsSync(this.file)) return emptyData()
    try {
      return migrate(JSON.parse(fs.readFileSync(this.file, 'utf8')))
    } catch (err) {
      // Never silently lose data: keep the unreadable file next to the new one.
      const backup = `${this.file}.corrupt-${Date.now()}`
      fs.copyFileSync(this.file, backup)
      console.error(`[store] could not read ${this.file}; backed up to ${backup}`, err)
      return emptyData()
    }
  }

  save(data: AppData): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true })
    const tmp = `${this.file}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(data), 'utf8')
    fs.renameSync(tmp, this.file)
  }
}

export interface DataStoreEvents {
  changed: [data: AppData, action: Action]
}

export class DataStore extends EventEmitter<DataStoreEvents> {
  private data: AppData
  private saveTimer: NodeJS.Timeout | null = null

  constructor(
    private readonly repo: Repository,
    private readonly saveDelayMs = 300
  ) {
    super()
    this.data = repo.load()
  }

  get(): AppData {
    return this.data
  }

  dispatch(action: Action): ID | undefined {
    const { data, createdId } = reduce(this.data, action, { now: new Date().toISOString(), newId: randomUUID })
    if (data === this.data) return createdId
    this.data = data
    this.scheduleSave()
    this.emit('changed', data, action)
    return createdId
  }

  /** Write any pending changes immediately (call before quitting). */
  flush(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer)
      this.saveTimer = null
    }
    this.repo.save(this.data)
  }

  private scheduleSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer)
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null
      try {
        this.repo.save(this.data)
      } catch (err) {
        console.error('[store] save failed', err)
      }
    }, this.saveDelayMs)
  }
}
