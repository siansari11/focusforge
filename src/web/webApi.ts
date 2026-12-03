/**
 * `window.api` for the installable web app (PWA). Implements the same
 * `FocusForgeApi` contract as the Electron preload and the Chrome extension,
 * so the React app runs unchanged.
 *
 * Unlike the extension there is no background worker: the page itself owns
 * the AppStore, the timer and the sync engine, and persists them in
 * localStorage. Other open tabs of the app pick up changes via `storage` events.
 *
 * Google sign-in uses Google Identity Services (a "Web application" OAuth
 * client). Access tokens last ~1 hour; a silent refresh is tried first, and if
 * the browser needs a click, sync pauses until the next "Sync now" / sign-in.
 */
import { emptyData } from '@shared/defaults'
import { fireDueReminders, REMINDER_CHECK_MS } from '@shared/features/reminders'
import { toCSV, toICS, toJSON } from '@shared/exporters'
import { AppStore } from '@shared/host/appStore'
import type { CloudProviderId, CloudStatus, ExportFormat, FocusForgeApi, SyncProviderInfo } from '@shared/ipc'
import { fetchMicrosoftEmail, OneDriveAppFolderStore } from '@shared/sync/onedrive'
import { isInteractive, withClick } from './interaction'
import { microsoftConfigured, microsoftSignIn, microsoftSignOut, microsoftToken } from './microsoftAuth'
import { migrate } from '@shared/migrations'
import { DriveAppDataStore, fetchGoogleEmail, GOOGLE_SCOPES, type RemoteStore, type TokenProvider } from '@shared/sync/drive'
import { SYNC_INTERVAL_MS, SyncEngine, type PersistedSyncState } from '@shared/sync/engine'
import { TimerController } from '@shared/timer/controller'
import type { AppData, PhaseCompletedEvent, TimerState } from '@shared/types'

declare const __FF_GOOGLE_WEB_CLIENT_ID__: string

const K = { data: 'ff:data', timer: 'ff:timer', sync: 'ff:sync', signedIn: 'ff:signedIn', token: 'ff:token', provider: 'ff:provider' } as const
const PULL_THROTTLE_MS = 60_000
const CLIENT_ID = (typeof __FF_GOOGLE_WEB_CLIENT_ID__ === 'string' ? __FF_GOOGLE_WEB_CLIENT_ID__ : '').trim()

type Listener<T> = (payload: T) => void

/* ------------------------------------------------------------------------- */
/* localStorage helpers (never throw – private mode / quota)                  */
/* ------------------------------------------------------------------------- */

function load<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function save(key: string, value: unknown): void {
  try {
    if (value === null || value === undefined) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage full or blocked – the app keeps working in memory */
  }
}

/* ------------------------------------------------------------------------- */
/* Google Identity Services (loaded on demand)                               */
/* ------------------------------------------------------------------------- */

interface GisTokenResponse {
  access_token?: string
  expires_in?: number
  error?: string
  error_description?: string
}
interface GisTokenClient {
  requestAccessToken(opts?: { prompt?: string }): void
}
interface GisWindow {
  google?: {
    accounts: {
      oauth2: {
        initTokenClient(cfg: {
          client_id: string
          scope: string
          callback: (r: GisTokenResponse) => void
          error_callback?: (e: { type: string; message?: string }) => void
        }): GisTokenClient
      }
    }
  }
}

let gisPromise: Promise<void> | null = null
function loadGis(): Promise<void> {
  return (gisPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => {
      gisPromise = null
      reject(new Error('Could not load Google sign-in. Check your internet connection.'))
    }
    document.head.appendChild(s)
  }))
}

interface StoredToken {
  token: string
  expiresAt: number
}

async function requestToken(prompt: '' | 'consent' | 'select_account'): Promise<string> {
  await loadGis()
  const gis = (window as unknown as GisWindow).google
  if (!gis) throw new Error('Google sign-in is not available.')
  return new Promise((resolve, reject) => {
    const client = gis.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: GOOGLE_SCOPES.join(' '),
      callback: (r) => {
        if (!r.access_token) return reject(new Error(r.error_description || r.error || 'Google sign-in failed.'))
        const t: StoredToken = { token: r.access_token, expiresAt: Date.now() + ((r.expires_in ?? 3600) - 60) * 1000 }
        save(K.token, t)
        resolve(t.token)
      },
      error_callback: (e) =>
        reject(new Error(e.type === 'popup_failed_to_open' || e.type === 'popup_closed' ? 'Google sign-in needs a click – press “Sync now”.' : e.message || 'Google sign-in was cancelled.'))
    })
    client.requestAccessToken({ prompt })
  })
}

/**
 * Google only renews browser tokens through a sign-in window. Opening that
 * window without a click caused a focus → sync → window loop (flicker), so it
 * is only allowed during a user action (sign-in, "Sync now").
 */
export const NEEDS_CLICK = 'Google sign-in expired – press “Sync now” to continue syncing.'

const tokenProvider: TokenProvider = async ({ refresh }) => {
  const cached = load<StoredToken>(K.token)
  if (!refresh && cached && cached.expiresAt > Date.now()) return cached.token
  if (!isInteractive()) throw new Error(NEEDS_CLICK)
  save(K.token, null)
  return requestToken('')
}

/* ------------------------------------------------------------------------- */
/* Browser helpers                                                           */
/* ------------------------------------------------------------------------- */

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

function notify(data: AppData, e: PhaseCompletedEvent): void {
  if (!data.settings.notifications || typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  const task = e.taskId ? data.tasks.find((t) => t.id === e.taskId) : undefined
  const title = e.phase === 'focus' ? 'Focus interval complete 🍅' : 'Break is over'
  const next = e.nextPhase === 'focus' ? 'Time to focus' : e.nextPhase === 'longBreak' ? 'Enjoy a long break' : 'Take a short break'
  const body = task ? `${task.title}\n${next}` : next
  const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'focusforge-timer' }
  // Android only shows notifications through the service worker.
  void navigator.serviceWorker?.getRegistration().then((reg) => {
    if (reg) void reg.showNotification(title, opts)
    else new Notification(title, opts)
  })
}

/* ------------------------------------------------------------------------- */
/* The API                                                                    */
/* ------------------------------------------------------------------------- */

export function createWebApi(): FocusForgeApi {
  const listeners = { data: new Set<Listener<AppData>>(), timer: new Set<Listener<TimerState>>(), phase: new Set<Listener<PhaseCompletedEvent>>(), cloud: new Set<Listener<CloudStatus>>() }
  const on = <T>(set: Set<Listener<T>>, cb: Listener<T>): (() => void) => (set.add(cb), () => void set.delete(cb))

  const savedData = load<unknown>(K.data)
  const store = new AppStore({
    initial: savedData ? migrate(savedData) : emptyData(),
    newId: () => crypto.randomUUID(),
    persist: (data) => save(K.data, data)
  })

  // Which online account holds the sync file (feature: Microsoft sync). Older installs stored only "signed in" = Google.
  let provider: CloudProviderId | null = load<CloudProviderId>(K.provider) ?? (load<boolean>(K.signedIn) ? 'google' : null)
  const makeRemote = (p: CloudProviderId | null): RemoteStore | null =>
    p === 'google' ? new DriveAppDataStore(tokenProvider) : p === 'microsoft' ? new OneDriveAppFolderStore(microsoftToken) : null
  let remote: RemoteStore | null = makeRemote(provider)
  let signedIn = provider !== null
  const setProvider = (p: CloudProviderId | null): void => {
    provider = p
    signedIn = p !== null
    remote = makeRemote(p)
    save(K.provider, p)
    save(K.signedIn, null)
  }

  // Fire the next phase exactly when the countdown hits zero (a 1 s ticker backs it up).
  let due: ReturnType<typeof setTimeout> | null = null
  const timer = new TimerController({
    store,
    initial: load<TimerState>(K.timer),
    onChange: (state) => {
      save(K.timer, state)
      if (due) clearTimeout(due)
      due = state.status === 'running' && state.endsAt ? setTimeout(() => timer.tick(), Math.max(0, state.endsAt - Date.now()) + 50) : null
      listeners.timer.forEach((l) => l(state))
    },
    onCompleted: (e) => {
      listeners.phase.forEach((l) => l(e))
      notify(store.get(), e)
    }
  })
  setInterval(() => timer.tick(), 1000)

  // feature: reminders – notify while the app is open (and on next open for missed ones).
  const showReminder = (title: string, body: string, tag: string): void => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag }
    void navigator.serviceWorker?.getRegistration().then((reg) => (reg ? void reg.showNotification(title, opts) : void new Notification(title, opts)))
  }
  const checkReminders = (): void => void fireDueReminders(store, (t, msg) => showReminder(msg.title, msg.body, `ff-reminder-${t.id}`))
  setTimeout(checkReminders, 2000)
  setInterval(checkReminders, REMINDER_CHECK_MS)

  const googleConfigured = CLIENT_ID.endsWith('.apps.googleusercontent.com')
  const configured = googleConfigured || microsoftConfigured
  const setupHint = configured ? null : 'Sync is not set up for this web app yet. See docs/WEB_APP.md (add a "Web application" OAuth client and set FOCUSFORGE_GOOGLE_WEB_CLIENT_ID).'
  const providers = [
    { id: 'google' as const, name: 'Google', configured: googleConfigured },
    { id: 'microsoft' as const, name: 'Microsoft', configured: microsoftConfigured }
  ]
  const cloudStatus = (): CloudStatus => ({ ...engine.status(), configured, setupHint, clientId: googleConfigured ? CLIENT_ID : null, provider, providers })

  const engine = new SyncEngine({
    host: { get: () => store.get(), applyRemote: (d) => store.applyRemote(d) },
    storage: { load: async () => load<PersistedSyncState>(K.sync), save: async (s) => save(K.sync, s) },
    remote: () => remote,
    device: `Web (${/Android|iPhone|iPad/i.test(navigator.userAgent) ? 'mobile' : 'browser'})`,
    onStatus: () => listeners.cloud.forEach((l) => l(cloudStatus()))
  })

  store.subscribe((data, source) => {
    if (source === 'local') engine.markDirty()
    listeners.data.forEach((l) => l(data))
  })

  // Sync window every 5 minutes (no-op unless something changed).
  const scheduleSync = (): void => engine.setNextSyncAt(new Date(Date.now() + SYNC_INTERVAL_MS))
  scheduleSync()
  setInterval(() => {
    scheduleSync()
    void engine.syncIfDirty()
  }, SYNC_INTERVAL_MS)

  // Push pending edits when the tab is hidden or closed; pull when it comes back.
  // Throttled by the last *attempt*, not the last success, so a failing sync can't retry in a loop.
  let lastPullAttempt = 0
  document.addEventListener('visibilitychange', () => {
    if (!signedIn) return
    if (document.visibilityState === 'hidden') void engine.syncIfDirty()
    else if (Date.now() - lastPullAttempt > PULL_THROTTLE_MS) {
      lastPullAttempt = Date.now()
      void engine.recover()
    }
  })

  // Another tab of the app changed something → mirror it here.
  window.addEventListener('storage', (e) => {
    if (e.key === K.data && e.newValue) store.applyRemote(migrate(JSON.parse(e.newValue)))
  })

  // Start-up: push edits left from last time, or pull recent changes from other devices.
  void engine.whenReady().then(() => {
    timer.tick()
    const st = engine.status()
    if (signedIn && (st.dirty || !st.lastSyncAt || Date.now() - Date.parse(st.lastSyncAt) > PULL_THROTTLE_MS)) {
      lastPullAttempt = Date.now()
      void engine.recover()
    }
  })

  const exportData = async (format: ExportFormat): Promise<string | null> => {
    const data = store.get()
    const name = `focusforge-${new Date().toISOString().slice(0, 10)}.${format}`
    if (format === 'json') download(name, toJSON(data), 'application/json')
    else if (format === 'csv') download(name, '﻿' + toCSV(data), 'text/csv')
    else download(name, toICS(data), 'text/calendar')
    return name
  }

  const api: FocusForgeApi = {
    getData: async () => store.get(),
    dispatch: async (action) => store.dispatch(action),
    onDataChanged: (cb) => on(listeners.data, cb),

    getTimer: async () => timer.get(),
    timer: async (cmd) => {
      // Ask once for notification permission when the user first starts a timer.
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') void Notification.requestPermission()
      return timer.command(cmd)
    },
    onTimerChanged: (cb) => on(listeners.timer, cb),
    onPhaseCompleted: (cb) => on(listeners.phase, cb),

    openMain: (route) => {
      if (route) location.hash = route
    },
    toggleWidget: () => undefined,
    setWidgetHeight: () => undefined,
    onNavigate: () => () => undefined,

    exportData,
    importData: async () => {
      const text = await pickFile('application/json,.json')
      if (!text) return false
      store.dispatch({ type: 'data/replace', data: JSON.parse(text) })
      return true
    },
    listSyncProviders: async (): Promise<SyncProviderInfo[]> => [
      { id: 'ics', name: 'Calendar (.ics)', description: 'Download dated tasks as an iCalendar file for Outlook, Google Calendar or Apple Calendar.', ready: true, direction: 'export' }
    ],
    runSync: async (id) => (id === 'ics' ? ((await exportData('ics')) ? 'Calendar downloaded.' : 'Cancelled') : `Unknown provider: ${id}`),

    cloud: {
      status: async () => {
        await engine.whenReady()
        return cloudStatus()
      },
      signIn: async (which = 'google') => withClick(async () => {
        if (!providers.find((p) => p.id === which)?.configured) throw new Error(setupHint ?? 'Not configured')
        if (provider && provider !== which) await api.cloud.signOut()
        if (which === 'microsoft') {
          await microsoftSignIn()
          setProvider('microsoft')
          engine.setAccount(await fetchMicrosoftEmail(microsoftToken).catch(() => null))
        } else {
          await requestToken('select_account')
          setProvider('google')
          engine.setAccount(await fetchGoogleEmail(tokenProvider).catch(() => null))
        }
        await engine.syncNow()
        return cloudStatus()
      }),
      signOut: async () => {
        await engine.flush()
        const was = provider
        const t = load<StoredToken>(K.token)
        setProvider(null)
        save(K.token, null)
        if (was === 'google' && t) await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(t.token)}`, { method: 'POST' }).catch(() => undefined)
        if (was === 'microsoft') await microsoftSignOut().catch(() => undefined)
        await engine.resetRemote()
        return cloudStatus()
      },
      syncNow: async () =>
        withClick(async () => {
          // A click is a user gesture, so a fresh token can be fetched here if the old one expired.
          const t = load<StoredToken>(K.token)
          if (provider === 'google' && (!t || t.expiresAt <= Date.now())) await requestToken('')
          await engine.syncNow()
          return cloudStatus()
        }),
      onStatus: (cb) => on(listeners.cloud, cb)
    },

    host: 'web',
    platform: 'web'
  }
  return api
}
