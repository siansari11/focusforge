/**
 * Main-process entry point. Wires together:
 *   DataStore   – persisted tasks/projects/sessions/settings
 *   TimerService– the one Pomodoro clock shared by every window
 *   windows     – the full app + the top-of-screen Today widget
 *   tray        – quick controls from the notification area
 *
 * Environment:
 *   FOCUSFORGE_USER_DATA=<dir>  use another data folder (portable use, testing)
 *
 * CLI flags (handy for development and CI):
 *   --demo   use a throw-away profile pre-filled with sample data
 *   --smoke  render every view, save screenshots to ./smoke-output, quit
 */
import { app, BrowserWindow, globalShortcut, nativeTheme, Notification } from 'electron'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { todayISO } from '@shared/dates'
import { buildDemoData } from '@shared/demo'
import { fireDueReminders, REMINDER_CHECK_MS } from '@shared/features/reminders'
import { IPC } from '@shared/ipc'
import type { AppData, PhaseCompletedEvent, Settings } from '@shared/types'
import { registerIpc } from './ipcHandlers'
import { runSmokeTest } from './smoke'
import { DesktopCloudSync } from './cloud/cloudSync'
import { ExtensionSetup } from './extensionSetup'
import { DataStore, JsonFileRepository } from './store'
import { TimerService } from './timerService'
import { AppTray } from './tray'
import { createMainWindow, createWidgetWindow, setWidgetHeight, widgetPosition } from './windows'

const args = process.argv.slice(1)
const DEMO = args.includes('--demo')
const SMOKE = args.includes('--smoke')

if (process.env.FOCUSFORGE_USER_DATA) app.setPath('userData', path.resolve(process.env.FOCUSFORGE_USER_DATA))
else if (DEMO || SMOKE) app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'focusforge-demo-')))
// Development runs (`npm run dev`) get their own data folder and instance lock,
// so they can never collide with – or hand over to – the installed app.
else if (!app.isPackaged) app.setPath('userData', path.join(app.getPath('appData'), 'FocusForge-dev'))
app.setAppUserModelId('app.focusforge.desktop')

if (!SMOKE && !app.requestSingleInstanceLock()) {
  app.quit()
} else {
  void app.whenReady().then(bootstrap)
}

let quitting = false

async function bootstrap(): Promise<void> {
  const store = new DataStore(new JsonFileRepository(path.join(app.getPath('userData'), 'focusforge-data.json')))
  if ((DEMO || SMOKE) && store.get().tasks.length === 0) {
    store.dispatch({ type: 'data/replace', data: buildDemoData(todayISO(), store.get().settings) })
  }
  if ((DEMO || SMOKE) && !store.get().settings.setupCompletedAt) {
    store.dispatch({ type: 'settings/update', patch: { setupCompletedAt: new Date().toISOString() } })
  }
  const timer = new TimerService(store)
  const extension = new ExtensionSetup(app.getPath('userData'))
  extension.refreshIfOutdated()
  // Google account sync (disabled in demo/smoke runs so they never touch the cloud).
  const cloud = DEMO || SMOKE ? null : new DesktopCloudSync(store, app.getPath('userData'), (status) => broadcast(IPC.cloudStatusChanged, status))

  let mainWin: BrowserWindow | null = null
  let widgetWin: BrowserWindow | null = null
  const settings = (): Settings => store.get().settings

  /* ---------------- windows ---------------- */

  const ensureMain = (show: boolean): BrowserWindow => {
    if (mainWin && !mainWin.isDestroyed()) return mainWin
    mainWin = createMainWindow({ show })
    mainWin.on('close', (e) => {
      // Keep running in the tray so the timer, widget and sounds continue.
      if (!quitting && settings().closeToTray) {
        e.preventDefault()
        mainWin?.hide()
      }
    })
    mainWin.on('closed', () => (mainWin = null))
    mainWin.on('focus', () => cloud?.onFocus())
    // Windows log-off / shutdown: save locally and try to push the last edits.
    mainWin.on('session-end', () => {
      store.flush()
      void cloud?.flush(4000)
    })
    return mainWin
  }

  const openMain = (route?: string): void => {
    const win = ensureMain(true)
    if (route) win.webContents.send(IPC.navigate, route)
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  }

  const ensureWidget = (): BrowserWindow => {
    if (widgetWin && !widgetWin.isDestroyed()) return widgetWin
    widgetWin = createWidgetWindow(settings().widget)
    let moveTimer: NodeJS.Timeout | null = null
    widgetWin.on('moved', () => {
      // Remember where the user dragged it.
      if (moveTimer) clearTimeout(moveTimer)
      moveTimer = setTimeout(() => {
        if (!widgetWin) return
        const [x, y] = widgetWin.getPosition()
        store.dispatch({ type: 'settings/update', patch: { widget: { anchor: 'custom', x, y } } })
      }, 400)
    })
    widgetWin.on('closed', () => (widgetWin = null))
    return widgetWin
  }

  const toggleWidget = (): void => {
    const enabled = !(widgetWin?.isVisible() ?? false)
    store.dispatch({ type: 'settings/update', patch: { widget: { enabled } } })
  }

  const windows = {
    openMain,
    toggleWidget,
    setWidgetHeight: (h: number) => widgetWin && setWidgetHeight(widgetWin, h)
  }

  /* ---------------- broadcast ---------------- */

  const all = (): BrowserWindow[] => [mainWin, widgetWin].filter((w): w is BrowserWindow => !!w && !w.isDestroyed())
  function broadcast(channel: string, payload: unknown): void {
    all().forEach((w) => w.webContents.send(channel, payload))
  }
  store.subscribe((data) => broadcast(IPC.dataChanged, data))
  timer.on('changed', (state) => {
    all().forEach((w) => w.webContents.send(IPC.timerChanged, state))
    tray.update(state)
  })
  timer.on('completed', (e) => {
    all().forEach((w) => w.webContents.send(IPC.phaseCompleted, e))
    notify(store.get(), e)
  })

  // feature: reminders – desktop notification for due reminders / follow-ups.
  const checkReminders = (): void =>
    void fireDueReminders(store, (_t, msg) => {
      if (Notification.isSupported()) new Notification({ title: msg.title, body: msg.body }).show()
    })
  checkReminders()
  setInterval(checkReminders, REMINDER_CHECK_MS)

  registerIpc(store, timer, windows, cloud, extension)

  /* ---------------- tray & shortcuts ---------------- */

  const toggleTimer = (): void => void timer.command({ type: 'toggle' })
  const tray = new AppTray({
    showMain: () => openMain(),
    toggleWidget,
    toggleTimer,
    quit: () => {
      quitting = true
      app.quit()
    }
  })

  const applySettings = (s: Settings, prev: Settings | null): void => {
    nativeTheme.themeSource = s.theme
    if (!SMOKE && !DEMO && app.isPackaged && (!prev || prev.launchAtLogin !== s.launchAtLogin)) {
      app.setLoginItemSettings({ openAtLogin: s.launchAtLogin, args: ['--hidden'] })
    }
    if (!prev || JSON.stringify(prev.shortcuts) !== JSON.stringify(s.shortcuts)) {
      globalShortcut.unregisterAll()
      tryRegister(s.shortcuts.toggleWidget, toggleWidget)
      tryRegister(s.shortcuts.toggleTimer, toggleTimer)
    }
    const w = ensureWidget()
    if (!prev || prev.widget.alwaysOnTop !== s.widget.alwaysOnTop) w.setAlwaysOnTop(s.widget.alwaysOnTop, 'floating')
    if (!prev || prev.widget.opacity !== s.widget.opacity) w.setOpacity(s.widget.opacity)
    if (prev && prev.widget.anchor !== s.widget.anchor && s.widget.anchor !== 'custom') {
      const { x, y } = widgetPosition(s.widget)
      w.setPosition(x, y)
    }
    if (prev && prev.widget.enabled !== s.widget.enabled) {
      if (s.widget.enabled) w.showInactive()
      else w.hide()
    }
  }

  let prevSettings: Settings | null = null
  applySettings(settings(), null)
  prevSettings = settings()
  store.subscribe((data) => {
    if (data.settings !== prevSettings) {
      applySettings(data.settings, prevSettings)
      prevSettings = data.settings
    }
  })

  // Starts the 5-minute sync windows and pushes edits left over from a crash.
  cloud?.start()

  const startHidden = args.includes('--hidden')
  ensureMain(!startHidden && !SMOKE)

  app.on('second-instance', () => openMain())
  app.on('activate', () => openMain())
  let cloudFlushed = false
  app.on('before-quit', (e) => {
    quitting = true
    store.flush()
    // Make sure the last edits reach the cloud file before we exit (max 8 s).
    if (cloud && !cloudFlushed && cloud.needsFlush()) {
      e.preventDefault()
      cloudFlushed = true
      void cloud.flush(8000).finally(() => app.quit())
      return
    }
    cloud?.stop()
    timer.dispose()
    tray.destroy()
  })
  app.on('will-quit', () => globalShortcut.unregisterAll())
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !settings().closeToTray) app.quit()
  })

  if (SMOKE) {
    const focusTaskId = store.get().tasks.find((t) => t.title === 'Write first draft')?.id ?? null
    await runSmokeTest({ main: ensureMain(false), widget: ensureWidget(), timer, focusTaskId, outDir: path.resolve('smoke-output') })
    // Bundled Chrome extension can be prepared and stamped with a client id.
    if (extension.status().available) {
      const fakeId = '123456789012-smoketest.apps.googleusercontent.com'
      extension.setClientId(fakeId)
      extension.prepare()
      const manifest = JSON.parse(fs.readFileSync(path.join(extension.status().folder, 'manifest.json'), 'utf8')) as { oauth2?: { client_id?: string } }
      const ok = manifest.oauth2?.client_id === fakeId
      console.log(`[smoke] chrome extension prepare: ${ok ? 'OK' : 'FAILED'}`)
      if (!ok) process.exitCode = 1
    } else {
      console.log('[smoke] chrome extension not bundled in this build – skipped')
    }
    quitting = true
    app.quit()
  }
}

function tryRegister(accelerator: string, fn: () => void): void {
  if (!accelerator) return
  try {
    if (!globalShortcut.register(accelerator, fn)) console.warn(`[shortcut] ${accelerator} is taken by another app`)
  } catch (err) {
    console.warn(`[shortcut] invalid accelerator "${accelerator}"`, err)
  }
}

function notify(data: AppData, e: PhaseCompletedEvent): void {
  if (!data.settings.notifications || !Notification.isSupported()) return
  const task = e.taskId ? data.tasks.find((t) => t.id === e.taskId) : undefined
  const title = e.phase === 'focus' ? 'Focus interval complete 🍅' : 'Break is over'
  const next = e.nextPhase === 'focus' ? 'Time to focus' : e.nextPhase === 'longBreak' ? 'Enjoy a long break' : 'Take a short break'
  new Notification({ title, body: task ? `${task.title}\n${next}` : next, silent: true }).show()
}
