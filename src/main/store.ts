/**
 * Desktop persistence for the shared {@link AppStore}.
 *
 *  ┌──────────┐ dispatch(action) ┌──────────┐ save (debounced) ┌────────────┐
 *  │ renderer │ ───────────────▶ │ AppStore │ ───────────────▶ │ Repository │
 *  └──────────┘ ◀── broadcast ── └──────────┘                  └────────────┘
 *
 * Storage is behind the {@link Repository} interface, so swapping the JSON
 * file for SQLite or anything else touches only this file.
 */
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { emptyData } from '@shared/defaults'
import { AppStore } from '@shared/host/appStore'
import { migrate } from '@shared/migrations'
import type { AppData } from '@shared/types'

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
    writeFileAtomic(this.file, JSON.stringify(data))
  }
}

export function writeFileAtomic(file: string, content: string | Buffer): void {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.tmp`
  fs.writeFileSync(tmp, content)
  fs.renameSync(tmp, file)
}

/** AppStore + debounced saving to a {@link Repository}. */
export class DataStore extends AppStore {
  private saveTimer: NodeJS.Timeout | null = null

  constructor(
    private readonly repo: Repository,
    saveDelayMs = 300
  ) {
    let scheduleSave = (): void => {}
    super({ initial: repo.load(), newId: randomUUID, persist: () => scheduleSave() })
    scheduleSave = () => {
      if (this.saveTimer) clearTimeout(this.saveTimer)
      this.saveTimer = setTimeout(() => this.flush(), saveDelayMs)
    }
  }

  /** Write any pending changes immediately (call before quitting). */
  flush(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer)
      this.saveTimer = null
    }
    try {
      this.repo.save(this.get())
    } catch (err) {
      console.error('[store] save failed', err)
    }
  }
}
