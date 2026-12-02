/**
 * IPC wiring. Each handler is a thin adapter from a channel in `IPC` to the
 * store, timer or window manager – no business logic lives here.
 */
import { BrowserWindow, dialog, ipcMain, app } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import type { Action } from '@shared/actions'
import { toCSV, toICS, toJSON } from '@shared/exporters'
import { IPC, type CloudStatus, type ExportFormat } from '@shared/ipc'
import type { TimerCommand } from '@shared/timer/engine'
import type { DesktopCloudSync } from './cloud/cloudSync'
import type { DataStore } from './store'
import { providers } from './sync'
import type { TimerService } from './timerService'

export interface WindowController {
  openMain(route?: string): void
  toggleWidget(): void
  setWidgetHeight(height: number): void
}

export function registerIpc(store: DataStore, timer: TimerService, windows: WindowController, cloud: DesktopCloudSync | null): void {
  ipcMain.handle(IPC.getData, () => store.get())
  ipcMain.handle(IPC.dispatch, (_e, action: Action) => store.dispatch(action))

  ipcMain.handle(IPC.getTimer, () => timer.get())
  ipcMain.handle(IPC.timerCommand, (_e, cmd: TimerCommand) => timer.command(cmd))

  ipcMain.on(IPC.openMain, (_e, route?: string) => windows.openMain(route))
  ipcMain.on(IPC.toggleWidget, () => windows.toggleWidget())
  ipcMain.on(IPC.setWidgetHeight, (_e, h: number) => windows.setWidgetHeight(h))

  ipcMain.handle(IPC.exportData, async (e, format: ExportFormat) => {
    const ext = { json: 'json', csv: 'csv', ics: 'ics' }[format]
    const owner = BrowserWindow.fromWebContents(e.sender) ?? undefined
    const opts = {
      title: 'Export',
      defaultPath: path.join(app.getPath('documents'), `focusforge-${new Date().toISOString().slice(0, 10)}.${ext}`),
      filters: [{ name: ext.toUpperCase(), extensions: [ext] }]
    }
    const { filePath, canceled } = owner ? await dialog.showSaveDialog(owner, opts) : await dialog.showSaveDialog(opts)
    if (canceled || !filePath) return null
    const data = store.get()
    const body = format === 'json' ? toJSON(data) : format === 'csv' ? '﻿' + toCSV(data) : toICS(data)
    fs.writeFileSync(filePath, body, 'utf8')
    return filePath
  })

  ipcMain.handle(IPC.importData, async (e) => {
    const owner = BrowserWindow.fromWebContents(e.sender) ?? undefined
    const opts = { title: 'Import backup', properties: ['openFile' as const], filters: [{ name: 'FocusForge backup', extensions: ['json'] }] }
    const { filePaths, canceled } = owner ? await dialog.showOpenDialog(owner, opts) : await dialog.showOpenDialog(opts)
    if (canceled || !filePaths[0]) return false
    const parsed = JSON.parse(fs.readFileSync(filePaths[0], 'utf8'))
    store.dispatch({ type: 'data/replace', data: parsed })
    return true
  })

  const noCloud = (): CloudStatus => ({
    configured: false,
    setupHint: 'Cloud sync is off in demo mode.',
    signedIn: false,
    syncing: false,
    dirty: false,
    dirtySince: null,
    lastSyncAt: null,
    lastRemoteVersion: null,
    lastError: null,
    email: null,
    nextSyncAt: null,
    remoteBytes: null
  })
  ipcMain.handle(IPC.cloudStatus, () => cloud?.status() ?? noCloud())
  ipcMain.handle(IPC.cloudConfigure, (_e, cfg: { clientId: string; clientSecret: string }) => cloud?.configure(cfg) ?? noCloud())
  ipcMain.handle(IPC.cloudSignIn, () => cloud?.signIn() ?? noCloud())
  ipcMain.handle(IPC.cloudSignOut, () => cloud?.signOut() ?? noCloud())
  ipcMain.handle(IPC.cloudSyncNow, () => cloud?.syncNow() ?? noCloud())

  ipcMain.handle(IPC.listSyncProviders, () => providers.map((p) => p.info()))
  ipcMain.handle(IPC.runSync, async (_e, id: string) => {
    const provider = providers.find((p) => p.info().id === id)
    return provider ? provider.run(store) : `Unknown provider: ${id}`
  })
}
