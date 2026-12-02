/**
 * `window.api` for extension pages. Implements the same `FocusForgeApi`
 * contract as the Electron preload, so the React app runs unchanged:
 * data/timer/sync calls go to the background worker over a Port, while
 * browser-only things (downloads, file picker, tabs) are handled in the page.
 */
import { toCSV, toICS, toJSON } from '@shared/exporters'
import type { CloudStatus, ExportFormat, FocusForgeApi, SyncProviderInfo } from '@shared/ipc'
import type { AppData, PhaseCompletedEvent, TimerState } from '@shared/types'
import { PORT_NAME, type BroadcastEvent, type EventName, type EventPayloads, type MethodName, type Methods, type Response } from './protocol'

type Listener<T> = (payload: T) => void

function createConnection() {
  let port: chrome.runtime.Port | null = null
  let nextId = 1
  const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void; method: MethodName; args: unknown[] }>()
  const listeners = new Map<EventName, Set<Listener<unknown>>>()
  const emit = (event: EventName, payload: unknown): void => listeners.get(event)?.forEach((l) => l(payload))

  const connect = (): chrome.runtime.Port => {
    const p = chrome.runtime.connect({ name: PORT_NAME })
    p.onMessage.addListener((msg: Response | BroadcastEvent) => {
      if ('event' in msg) {
        emit(msg.event, msg.payload)
        return
      }
      const entry = pending.get(msg.id)
      if (!entry) return
      pending.delete(msg.id)
      if ('error' in msg) entry.reject(new Error(msg.error))
      else entry.resolve(msg.result)
    })
    // The worker can be restarted by Chrome – reconnect and replay in-flight calls.
    p.onDisconnect.addListener(() => {
      port = null
      const inflight = [...pending.entries()]
      pending.clear()
      const untypedCall = call as (m: MethodName, ...a: unknown[]) => Promise<unknown>
      for (const [, e] of inflight) void untypedCall(e.method, ...e.args).then(e.resolve, e.reject)
      // Re-subscribe so broadcasts keep flowing.
      setTimeout(() => {
        port ??= connect()
        void call('getData').then((d) => emit('data', d))
        void call('getTimer').then((t) => emit('timer', t))
      }, 100)
    })
    return p
  }

  function call<M extends MethodName>(method: M, ...args: Methods[M]['args']): Promise<Methods[M]['result']> {
    port ??= connect()
    const id = nextId++
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve: resolve as (v: unknown) => void, reject, method, args })
      port!.postMessage({ id, method, args })
    })
  }

  function on<E extends EventName>(event: E, cb: Listener<EventPayloads[E]>): () => void {
    port ??= connect()
    const set = listeners.get(event) ?? new Set()
    listeners.set(event, set)
    set.add(cb as Listener<unknown>)
    return () => void set.delete(cb as Listener<unknown>)
  }

  return { call, on }
}

function download(name: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

function pickFile(accept: string): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.onchange = () => {
      const file = input.files?.[0]
      if (!file) return resolve(null)
      void file.text().then(resolve)
    }
    input.click()
  })
}

export function createExtensionApi(): FocusForgeApi {
  const conn = createConnection()
  const appUrl = chrome.runtime.getURL('app.html')

  // Chrome alarms can fire up to ~30 s late; an open page nudges the worker
  // the moment its countdown reaches zero so the next phase starts on time.
  let due: ReturnType<typeof setTimeout> | null = null
  const scheduleTick = (t: TimerState): TimerState => {
    if (due) clearTimeout(due)
    due = t.status === 'running' && t.endsAt ? setTimeout(() => void conn.call('tick'), Math.max(0, t.endsAt - Date.now()) + 50) : null
    return t
  }
  conn.on('timer', scheduleTick)

  const exportData = async (format: ExportFormat): Promise<string | null> => {
    const data = await conn.call('getData')
    const name = `focusforge-${new Date().toISOString().slice(0, 10)}.${format}`
    if (format === 'json') download(name, toJSON(data), 'application/json')
    else if (format === 'csv') download(name, '﻿' + toCSV(data), 'text/csv')
    else download(name, toICS(data), 'text/calendar')
    return name
  }

  return {
    getData: () => conn.call('getData'),
    dispatch: (action) => conn.call('dispatch', action),
    onDataChanged: (cb: Listener<AppData>) => conn.on('data', cb),

    getTimer: () => conn.call('getTimer').then(scheduleTick),
    timer: (cmd) => conn.call('timer', cmd).then(scheduleTick),
    onTimerChanged: (cb: Listener<TimerState>) => conn.on('timer', cb),
    onPhaseCompleted: (cb: Listener<PhaseCompletedEvent>) => conn.on('phase', cb),

    openMain: (route) => {
      const url = route ? `${appUrl}#${route}` : appUrl
      void chrome.tabs.query({ url: `${appUrl}*` }).then((tabs) => {
        const tab = tabs[0]
        if (tab?.id !== undefined) {
          void chrome.tabs.update(tab.id, { active: true, ...(route ? { url } : {}) })
          if (tab.windowId !== undefined) void chrome.windows.update(tab.windowId, { focused: true })
        } else {
          void chrome.tabs.create({ url })
        }
      })
    },
    // In the browser the "widget" is the toolbar popup – hiding it = closing it.
    toggleWidget: () => window.close(),
    setWidgetHeight: () => undefined,
    onNavigate: () => () => undefined,

    exportData,
    importData: async () => {
      const text = await pickFile('application/json,.json')
      if (!text) return false
      await conn.call('dispatch', { type: 'data/replace', data: JSON.parse(text) })
      return true
    },
    listSyncProviders: async (): Promise<SyncProviderInfo[]> => [
      { id: 'ics', name: 'Calendar (.ics)', description: 'Download dated tasks as an iCalendar file for Outlook, Google Calendar or Apple Calendar.', ready: true, direction: 'export' }
    ],
    runSync: async (id) => (id === 'ics' ? ((await exportData('ics')) ? 'Calendar downloaded.' : 'Cancelled') : `Unknown provider: ${id}`),

    cloud: {
      status: () => conn.call('cloudStatus'),
      signIn: () => conn.call('cloudSignIn'),
      signOut: () => conn.call('cloudSignOut'),
      syncNow: () => conn.call('cloudSyncNow'),
      onStatus: (cb: Listener<CloudStatus>) => conn.on('cloud', cb)
    },

    host: 'extension',
    platform: 'web'
  }
}
