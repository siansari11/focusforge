/**
 * Window management: the full app window and the compact always-on-top
 * "Today" widget that docks at the top of the screen.
 */
import { BrowserWindow, screen, shell } from 'electron'
import path from 'node:path'
import type { WidgetSettings } from '@shared/types'

export const WIDGET_WIDTH = 480
export const WIDGET_COLLAPSED_HEIGHT = 52
const WIDGET_MAX_HEIGHT = 520
const WIDGET_MARGIN_TOP = 6

const preload = path.join(__dirname, '../preload/index.js')
export const iconPath = path.join(__dirname, '../../resources/icon.png')

/** Load an HTML entry from the Vite dev server or the built files. */
function load(win: BrowserWindow, page: 'index' | 'widget', hash = ''): Promise<void> {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl) return win.loadURL(`${devUrl}/${page}.html${hash ? `#${hash}` : ''}`)
  return win.loadFile(path.join(__dirname, `../renderer/${page}.html`), hash ? { hash } : undefined)
}

function hardenNavigation(win: BrowserWindow): void {
  // Open external links in the user's browser; never navigate the app away.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e, url) => {
    const current = win.webContents.getURL().split('#')[0]
    if (url.split('#')[0] !== current) e.preventDefault()
  })
}

export function createMainWindow(opts: { show: boolean }): BrowserWindow {
  const win = new BrowserWindow({
    width: 1240,
    height: 800,
    minWidth: 880,
    minHeight: 560,
    show: false,
    title: 'FocusForge',
    icon: iconPath,
    autoHideMenuBar: true,
    backgroundColor: '#f6f6f7',
    webPreferences: { preload, sandbox: false, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
  })
  hardenNavigation(win)
  if (opts.show) win.once('ready-to-show', () => win.show())
  void load(win, 'index')
  return win
}

/** Where the widget should sit for a given anchor on the primary display. */
export function widgetPosition(settings: WidgetSettings): { x: number; y: number } {
  const area = screen.getPrimaryDisplay().workArea
  if (settings.anchor === 'custom' && settings.x !== null && settings.y !== null) {
    // Keep it on-screen if the monitor layout changed since it was saved.
    const visible = screen.getAllDisplays().some((d) => {
      const b = d.workArea
      return settings.x! >= b.x - 40 && settings.x! < b.x + b.width - 40 && settings.y! >= b.y - 10 && settings.y! < b.y + b.height - 20
    })
    if (visible) return { x: settings.x, y: settings.y }
  }
  const y = area.y + WIDGET_MARGIN_TOP
  if (settings.anchor === 'top-left') return { x: area.x + 12, y }
  if (settings.anchor === 'top-right') return { x: area.x + area.width - WIDGET_WIDTH - 12, y }
  return { x: Math.round(area.x + (area.width - WIDGET_WIDTH) / 2), y }
}

export function createWidgetWindow(settings: WidgetSettings): BrowserWindow {
  const { x, y } = widgetPosition(settings)
  const win = new BrowserWindow({
    x,
    y,
    width: WIDGET_WIDTH,
    height: WIDGET_COLLAPSED_HEIGHT,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: settings.alwaysOnTop,
    title: 'FocusForge widget',
    icon: iconPath,
    webPreferences: { preload, sandbox: false, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
  })
  // 'floating' keeps it above normal windows without covering system UI.
  if (settings.alwaysOnTop) win.setAlwaysOnTop(true, 'floating')
  win.setOpacity(settings.opacity)
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  hardenNavigation(win)
  win.once('ready-to-show', () => {
    if (settings.enabled) win.showInactive()
  })
  void load(win, 'widget')
  return win
}

/** Grow/shrink the widget when its dropdown opens, keeping its top edge fixed. */
export function setWidgetHeight(win: BrowserWindow, height: number): void {
  const h = Math.max(WIDGET_COLLAPSED_HEIGHT, Math.min(WIDGET_MAX_HEIGHT, Math.round(height)))
  const b = win.getBounds()
  if (b.height !== h) win.setBounds({ x: b.x, y: b.y, width: WIDGET_WIDTH, height: h })
}
