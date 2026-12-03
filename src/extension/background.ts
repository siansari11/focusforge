/**
 * Chrome extension service worker – the browser counterpart of the Electron
 * main process. It owns the single source of truth (AppStore + timer) and the
 * Google Drive sync engine; pages talk to it over a runtime Port.
 *
 * Service workers are suspended when idle, so everything that matters is
 * persisted in chrome.storage.local and every schedule is a chrome.alarm:
 *   ff-phase-end  → end of the running Pomodoro interval
 *   ff-sync       → the 5-minute sync window (uploads only if something changed)
 *
 * Abrupt endings are covered three ways:
 *   1. the dirty flag is stored the moment an edit happens;
 *   2. when the last app page/popup disconnects, pending edits are pushed;
 *   3. on browser start-up / worker wake-up, leftover edits are pushed first.
 */
import { emptyData } from '@shared/defaults'
import { fireDueReminders } from '@shared/features/reminders'
import { AppStore } from '@shared/host/appStore'
import type { CloudStatus } from '@shared/ipc'
import { migrate } from '@shared/migrations'
import { DriveAppDataStore, fetchGoogleEmail, type RemoteStore, type TokenProvider } from '@shared/sync/drive'
import { SYNC_INTERVAL_MS, SyncEngine, type PersistedSyncState } from '@shared/sync/engine'
import { TimerController } from '@shared/timer/controller'
import type { PhaseCompletedEvent, TimerState } from '@shared/types'
import { PORT_NAME, type BroadcastEvent, type MethodName, type Methods, type Request, type Response } from './protocol'

const K = { data: 'ff:data', timer: 'ff:timer', sync: 'ff:sync', signedIn: 'ff:signedIn' } as const
const ALARM_PHASE = 'ff-phase-end'
const ALARM_SYNC = 'ff-sync'
/** feature: reminders */
const ALARM_REMINDERS = 'ff-reminders'
const PULL_THROTTLE_MS = 60_000

const ports = new Set<chrome.runtime.Port>()
const broadcast = (msg: BroadcastEvent): void => ports.forEach((p) => p.postMessage(msg))

/* ------------------------------------------------------------------------- */
/* Google auth (chrome.identity uses the Google account signed in to Chrome)  */
/* ------------------------------------------------------------------------- */

let lastToken: string | null = null

const oauthConfigured = (): boolean => {
  const id = chrome.runtime.getManifest().oauth2?.client_id ?? ''
  return id.endsWith('.apps.googleusercontent.com')
}

async function getToken(interactive: boolean): Promise<string> {
  const result = await chrome.identity.getAuthToken({ interactive })
  if (!result?.token) throw new Error('Google sign-in was cancelled.')
  lastToken = result.token
  return result.token
}

const tokenProvider: TokenProvider = async ({ refresh }) => {
  if (refresh && lastToken) await chrome.identity.removeCachedAuthToken({ token: lastToken })
  return getToken(false)
}

/* ------------------------------------------------------------------------- */
/* Boot: load everything from storage once per worker lifetime               */
/* ------------------------------------------------------------------------- */

interface Host {
  store: AppStore
  timer: TimerController
  engine: SyncEngine
  signedIn: boolean
}

let hostPromise: Promise<Host> | null = null
const host = (): Promise<Host> => (hostPromise ??= boot())

async function boot(): Promise<Host> {
  const saved = await chrome.storage.local.get([K.data, K.timer, K.signedIn])
  const store = new AppStore({
    initial: saved[K.data] ? migrate(saved[K.data]) : emptyData(),
    newId: () => crypto.randomUUID(),
    persist: (data) => void chrome.storage.local.set({ [K.data]: data })
  })

  let remote: RemoteStore | null = saved[K.signedIn] ? new DriveAppDataStore(tokenProvider) : null

  const timer = new TimerController({
    store,
    initial: (saved[K.timer] as TimerState | undefined) ?? null,
    onChange: (state) => {
      void chrome.storage.local.set({ [K.timer]: state })
      if (state.status === 'running' && state.endsAt) void chrome.alarms.create(ALARM_PHASE, { when: state.endsAt })
      else void chrome.alarms.clear(ALARM_PHASE)
      broadcast({ event: 'timer', payload: state })
    },
    onCompleted: (e) => {
      broadcast({ event: 'phase', payload: e })
      notify(store, e)
    }
  })

  const engine = new SyncEngine({
    host: { get: () => store.get(), applyRemote: (d) => store.applyRemote(d) },
    storage: {
      load: async () => ((await chrome.storage.local.get(K.sync))[K.sync] as PersistedSyncState | undefined) ?? null,
      save: (state) => chrome.storage.local.set({ [K.sync]: state })
    },
    remote: () => remote,
    device: 'Chrome extension',
    onStatus: (s) => broadcast({ event: 'cloud', payload: { ...s, configured: oauthConfigured(), setupHint: setupHint() } })
  })

  const h: Host = { store, timer, engine, signedIn: !!saved[K.signedIn] }

  store.subscribe((data, source) => {
    if (source === 'local') engine.markDirty()
    broadcast({ event: 'data', payload: data })
  })

  // Expose sign-in state changes to the closures above.
  setRemote = (signedIn) => {
    h.signedIn = signedIn
    remote = signedIn ? new DriveAppDataStore(tokenProvider) : null
    void chrome.storage.local.set({ [K.signedIn]: signedIn })
  }

  await ensureSyncAlarm(h.engine)
  // An interval may have ended while the worker was asleep.
  h.timer.tick()
  // Push edits left by an abrupt exit, or pull recent changes from other devices.
  await h.engine.whenReady()
  const st = h.engine.status()
  if (h.signedIn && (st.dirty || !st.lastSyncAt || Date.now() - Date.parse(st.lastSyncAt) > PULL_THROTTLE_MS)) void h.engine.recover()
  return h
}

let setRemote: (signedIn: boolean) => void = () => undefined

function setupHint(): string | null {
  return oauthConfigured() ? null : 'Not connected yet: in the FocusForge desktop app open Settings → Chrome extension, add the extension client, then click ↻ on FocusForge in chrome://extensions.'
}

async function ensureSyncAlarm(engine: SyncEngine): Promise<void> {
  let alarm = await chrome.alarms.get(ALARM_SYNC)
  if (!alarm) {
    await chrome.alarms.create(ALARM_SYNC, { periodInMinutes: SYNC_INTERVAL_MS / 60_000 })
    await chrome.alarms.create(ALARM_REMINDERS, { periodInMinutes: 1 })
    alarm = await chrome.alarms.get(ALARM_SYNC)
  }
  engine.setNextSyncAt(alarm ? new Date(alarm.scheduledTime) : null)
}

function notify(store: AppStore, e: PhaseCompletedEvent): void {
  if (!store.get().settings.notifications) return
  const task = e.taskId ? store.get().tasks.find((t) => t.id === e.taskId) : undefined
  const title = e.phase === 'focus' ? 'Focus interval complete 🍅' : 'Break is over'
  const next = e.nextPhase === 'focus' ? 'Time to focus' : e.nextPhase === 'longBreak' ? 'Enjoy a long break' : 'Take a short break'
  chrome.notifications.create({ type: 'basic', iconUrl: 'icons/icon.png', title, message: task ? `${task.title}\n${next}` : next })
}

/* ------------------------------------------------------------------------- */
/* Request handling                                                          */
/* ------------------------------------------------------------------------- */

async function cloudStatus(h: Host): Promise<CloudStatus> {
  await h.engine.whenReady()
  return { ...h.engine.status(), configured: oauthConfigured(), setupHint: setupHint() }
}

const handlers: { [M in MethodName]: (h: Host, ...args: Methods[M]['args']) => Promise<Methods[M]['result']> | Methods[M]['result'] } = {
  getData: (h) => h.store.get(),
  dispatch: (h, action) => h.store.dispatch(action),
  getTimer: (h) => h.timer.get(),
  timer: (h, cmd) => h.timer.command(cmd),
  tick: (h) => (h.timer.tick(), h.timer.get()),
  cloudStatus: (h) => cloudStatus(h),
  cloudSignIn: async (h) => {
    if (!oauthConfigured()) throw new Error(setupHint() ?? 'Not configured')
    await getToken(true)
    setRemote(true)
    h.engine.setAccount(await fetchGoogleEmail(tokenProvider).catch(() => null))
    await h.engine.syncNow()
    return cloudStatus(h)
  },
  cloudSignOut: async (h) => {
    await h.engine.flush() // push the last edits before disconnecting
    setRemote(false)
    if (lastToken) {
      await chrome.identity.removeCachedAuthToken({ token: lastToken })
      await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(lastToken)}`, { method: 'POST' }).catch(() => undefined)
      lastToken = null
    }
    await h.engine.resetRemote()
    return cloudStatus(h)
  },
  cloudSyncNow: async (h) => {
    await h.engine.syncNow()
    return cloudStatus(h)
  }
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== PORT_NAME) return
  ports.add(port)
  port.onMessage.addListener(async (req: Request) => {
    let res: Response
    try {
      const h = await host()
      const fn = handlers[req.method] as (h: Host, ...a: unknown[]) => unknown
      res = { id: req.id, result: await fn(h, ...req.args) }
    } catch (err) {
      res = { id: req.id, error: err instanceof Error ? err.message : String(err) }
    }
    try {
      port.postMessage(res)
    } catch {
      /* page went away */
    }
  })
  port.onDisconnect.addListener(() => {
    ports.delete(port)
    // Last window of the app closed (or crashed) → push pending edits now.
    if (ports.size === 0) void host().then((h) => h.engine.syncIfDirty())
  })
})

chrome.alarms.onAlarm.addListener(async (alarm) => {
  const h = await host()
  if (alarm.name === ALARM_PHASE) h.timer.tick()
  if (alarm.name === ALARM_REMINDERS)
    fireDueReminders(h.store, (t, msg) => chrome.notifications.create(`ff-reminder-${t.id}`, { type: 'basic', iconUrl: 'icons/icon.png', title: msg.title, message: msg.body }))
  if (alarm.name === ALARM_SYNC) {
    await h.engine.syncIfDirty()
    h.engine.setNextSyncAt(new Date(Date.now() + SYNC_INTERVAL_MS))
  }
})

// Browser start-up and extension install/update both boot the host, which
// recovers any edits that didn't reach the cloud before the last shutdown.
chrome.runtime.onStartup.addListener(() => void host())
chrome.runtime.onInstalled.addListener(() => void host())

// Clicking the notification opens the full app.
chrome.notifications.onClicked.addListener(() => void chrome.tabs.create({ url: chrome.runtime.getURL('app.html#/timer') }))
