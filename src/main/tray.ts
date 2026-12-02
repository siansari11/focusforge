import { Menu, Tray, nativeImage } from 'electron'
import { formatClock } from '@shared/dates'
import { remainingAt } from '@shared/timer/engine'
import type { TimerState } from '@shared/types'
import { iconPath } from './windows'

export interface TrayHandlers {
  showMain: () => void
  toggleWidget: () => void
  toggleTimer: () => void
  quit: () => void
}

const PHASE_LABEL = { focus: 'Focus', shortBreak: 'Short break', longBreak: 'Long break' } as const

/** System-tray icon: quick controls + live countdown in the tooltip. */
export class AppTray {
  private tray: Tray

  constructor(private readonly handlers: TrayHandlers) {
    const image = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
    this.tray = new Tray(image)
    this.tray.setToolTip('FocusForge')
    this.tray.on('click', handlers.showMain)
    this.update(null)
  }

  update(state: TimerState | null): void {
    const running = state?.status === 'running'
    if (state) {
      const label = `${PHASE_LABEL[state.phase]} · ${formatClock(remainingAt(state, Date.now()))}${state.status === 'paused' ? ' (paused)' : ''}`
      this.tray.setToolTip(`FocusForge — ${label}`)
    }
    this.tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: 'Open FocusForge', click: this.handlers.showMain },
        { label: 'Show / hide Today widget', click: this.handlers.toggleWidget },
        { type: 'separator' },
        { label: running ? 'Pause timer' : 'Start timer', click: this.handlers.toggleTimer },
        { type: 'separator' },
        { label: 'Quit', click: this.handlers.quit }
      ])
    )
  }

  destroy(): void {
    this.tray.destroy()
  }
}
