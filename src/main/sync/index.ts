/**
 * Pluggable sync / integration providers.
 *
 * A provider is anything that moves tasks between FocusForge and another
 * system. Implement {@link SyncProvider}, add it to {@link providers}, and it
 * appears automatically under Settings → Sync & integrations.
 *
 * See docs/SYNC.md for a walkthrough of building the Google Tasks and
 * Microsoft To Do providers (they need an OAuth client id you register).
 */
import { app, dialog } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { toICS } from '@shared/exporters'
import type { SyncProviderInfo } from '@shared/ipc'
import type { DataStore } from '../store'

export interface SyncProvider {
  info(): SyncProviderInfo
  /** Perform a sync. Resolve with a short human-readable result. */
  run(store: DataStore): Promise<string>
}

/** Writes an iCalendar feed of dated tasks that calendars can import. */
class IcsCalendarProvider implements SyncProvider {
  info(): SyncProviderInfo {
    return {
      id: 'ics',
      name: 'Calendar (.ics)',
      description: 'Export dated tasks as an iCalendar file for Outlook, Google Calendar or Apple Calendar.',
      ready: true,
      direction: 'export'
    }
  }

  async run(store: DataStore): Promise<string> {
    const { filePath, canceled } = await dialog.showSaveDialog({
      title: 'Export calendar',
      defaultPath: path.join(app.getPath('documents'), 'FocusForge.ics'),
      filters: [{ name: 'iCalendar', extensions: ['ics'] }]
    })
    if (canceled || !filePath) return 'Cancelled'
    fs.writeFileSync(filePath, toICS(store.get()), 'utf8')
    return `Calendar written to ${filePath}`
  }
}

/**
 * Placeholder for OAuth-based task services. They are listed so users can see
 * what's planned; `ready: false` until a client id is configured and the
 * provider is implemented (docs/SYNC.md).
 */
class OAuthTaskProviderStub implements SyncProvider {
  constructor(
    private readonly id: string,
    private readonly name: string,
    private readonly envVar: string
  ) {}

  info(): SyncProviderInfo {
    return {
      id: this.id,
      name: this.name,
      description: `Two-way task sync. Requires your own OAuth client id in ${this.envVar} – see docs/SYNC.md.`,
      ready: false,
      direction: 'two-way'
    }
  }

  async run(): Promise<string> {
    return `${this.name} sync is not configured yet. See docs/SYNC.md to enable it.`
  }
}

export const providers: SyncProvider[] = [
  new IcsCalendarProvider(),
  new OAuthTaskProviderStub('google-tasks', 'Google Tasks', 'FOCUSFORGE_GOOGLE_CLIENT_ID'),
  new OAuthTaskProviderStub('ms-todo', 'Microsoft To Do', 'FOCUSFORGE_MS_CLIENT_ID')
]
