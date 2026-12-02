/**
 * Preload bridge: exposes the typed `FocusForgeApi` as `window.api`.
 * Renderers never get direct access to Node or ipcRenderer.
 */
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC, type FocusForgeApi } from '../shared/ipc'

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_e: IpcRendererEvent, payload: T): void => cb(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: FocusForgeApi = {
  getData: () => ipcRenderer.invoke(IPC.getData),
  dispatch: (action) => ipcRenderer.invoke(IPC.dispatch, action),
  onDataChanged: (cb) => subscribe(IPC.dataChanged, cb),

  getTimer: () => ipcRenderer.invoke(IPC.getTimer),
  timer: (cmd) => ipcRenderer.invoke(IPC.timerCommand, cmd),
  onTimerChanged: (cb) => subscribe(IPC.timerChanged, cb),
  onPhaseCompleted: (cb) => subscribe(IPC.phaseCompleted, cb),

  openMain: (route) => ipcRenderer.send(IPC.openMain, route),
  toggleWidget: () => ipcRenderer.send(IPC.toggleWidget),
  setWidgetHeight: (h) => ipcRenderer.send(IPC.setWidgetHeight, h),
  onNavigate: (cb) => subscribe(IPC.navigate, cb),

  exportData: (format) => ipcRenderer.invoke(IPC.exportData, format),
  importData: () => ipcRenderer.invoke(IPC.importData),
  listSyncProviders: () => ipcRenderer.invoke(IPC.listSyncProviders),
  runSync: (id) => ipcRenderer.invoke(IPC.runSync, id),

  cloud: {
    status: () => ipcRenderer.invoke(IPC.cloudStatus),
    signIn: () => ipcRenderer.invoke(IPC.cloudSignIn),
    signOut: () => ipcRenderer.invoke(IPC.cloudSignOut),
    syncNow: () => ipcRenderer.invoke(IPC.cloudSyncNow),
    configure: (cfg) => ipcRenderer.invoke(IPC.cloudConfigure, cfg),
    onStatus: (cb) => subscribe(IPC.cloudStatusChanged, cb)
  },

  setup: {
    importGoogleClientFile: () => ipcRenderer.invoke(IPC.setupImportGoogleClient),
    readClipboardText: () => ipcRenderer.invoke(IPC.setupReadClipboard),
    extensionStatus: () => ipcRenderer.invoke(IPC.extStatus),
    setExtensionClientId: (id) => ipcRenderer.invoke(IPC.extSetClientId, id),
    importExtensionClientFile: () => ipcRenderer.invoke(IPC.extImportClient),
    prepareExtension: () => ipcRenderer.invoke(IPC.extPrepare),
    openChromeExtensions: () => ipcRenderer.invoke(IPC.extOpenChrome),
    showExtensionFolder: () => ipcRenderer.invoke(IPC.extShowFolder)
  },

  host: 'desktop',
  platform: process.platform
}

contextBridge.exposeInMainWorld('api', api)
