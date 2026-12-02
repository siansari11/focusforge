/**
 * Prepares the Chrome extension that ships inside the installer, so using
 * FocusForge in Chrome needs no build tools and no GitHub:
 *
 *  1. copy <install dir>/resources/chrome-extension → %APPDATA%/FocusForge/chrome-extension
 *     (a stable folder that survives app updates),
 *  2. write the user's Chrome-extension OAuth client id into its manifest,
 *  3. open chrome://extensions so the user can "Load unpacked" that folder.
 *
 * The client id can be changed later; the folder is simply re-written and
 * the user clicks ↻ on the extension card.
 */
import { app, shell } from 'electron'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import type { ExtensionSetupStatus } from '@shared/ipc'
import { EXTENSION_ID } from '@shared/sync/googleSetup'
import { writeFileAtomic } from './store'

const CHROME_CANDIDATES = [
  path.join(process.env['ProgramFiles'] ?? 'C:\\Program Files', 'Google\\Chrome\\Application\\chrome.exe'),
  path.join(process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', 'Google\\Chrome\\Application\\chrome.exe'),
  path.join(process.env['LOCALAPPDATA'] ?? '', 'Google\\Chrome\\Application\\chrome.exe'),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome'
]

export class ExtensionSetup {
  private readonly target: string
  private readonly configFile: string

  constructor(userData: string) {
    this.target = path.join(userData, 'chrome-extension')
    this.configFile = path.join(userData, 'extension-client.json')
  }

  /** Bundled build: resources/ in the installed app, dist-extension/ in development. */
  private get source(): string {
    return app.isPackaged ? path.join(process.resourcesPath, 'chrome-extension') : path.resolve('dist-extension')
  }

  private clientId(): string | null {
    try {
      return (JSON.parse(fs.readFileSync(this.configFile, 'utf8')) as { clientId?: string }).clientId ?? null
    } catch {
      return null
    }
  }

  private chromePath(): string | null {
    return CHROME_CANDIDATES.find((p) => p && fs.existsSync(p)) ?? null
  }

  status(): ExtensionSetupStatus {
    return {
      available: fs.existsSync(path.join(this.source, 'manifest.json')),
      folder: this.target,
      prepared: fs.existsSync(path.join(this.target, 'manifest.json')),
      clientId: this.clientId(),
      extensionId: EXTENSION_ID,
      chromeFound: this.chromePath() !== null
    }
  }

  setClientId(clientId: string | null): ExtensionSetupStatus {
    writeFileAtomic(this.configFile, JSON.stringify({ clientId: clientId?.trim() || null }))
    if (this.status().prepared) this.prepare()
    return this.status()
  }

  /** Copy the bundled extension and stamp the client id into its manifest. */
  prepare(): ExtensionSetupStatus {
    if (!this.status().available) throw new Error('This installation does not include the Chrome extension.')
    fs.rmSync(this.target, { recursive: true, force: true })
    fs.cpSync(this.source, this.target, { recursive: true })
    const manifestPath = path.join(this.target, 'manifest.json')
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as { oauth2?: { client_id: string } }
    manifest.oauth2 = { ...(manifest.oauth2 ?? { client_id: '' }), client_id: this.clientId() ?? 'NOT_CONFIGURED' } as { client_id: string }
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2))
    return this.status()
  }

  /** Keep the prepared copy in step with the installed app after updates. */
  refreshIfOutdated(): void {
    try {
      if (!this.status().prepared || !this.status().available) return
      const version = (dir: string): string => (JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as { version: string }).version
      if (version(this.source) !== version(this.target)) this.prepare()
    } catch (err) {
      console.warn('[extension] refresh failed', err)
    }
  }

  openChromeExtensions(): boolean {
    const chrome = this.chromePath()
    if (!chrome) {
      void shell.openExternal('https://www.google.com/chrome/')
      return false
    }
    spawn(chrome, ['chrome://extensions/'], { detached: true, stdio: 'ignore' }).unref()
    return true
  }

  showFolder(): void {
    if (!this.status().prepared) this.prepare()
    void shell.openPath(this.target)
  }
}
