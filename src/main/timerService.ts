/**
 * Drives the shared {@link TimerController} in real time on the desktop.
 *
 * Living in the main process means the timer keeps running when every window
 * is hidden, and the main window, widget and tray always agree.
 */
import { EventEmitter } from 'node:events'
import { TimerController } from '@shared/timer/controller'
import type { TimerCommand } from '@shared/timer/engine'
import type { PhaseCompletedEvent, TimerState } from '@shared/types'
import type { DataStore } from './store'

const TICK_MS = 250

export interface TimerServiceEvents {
  changed: [state: TimerState]
  completed: [event: PhaseCompletedEvent]
}

export class TimerService extends EventEmitter<TimerServiceEvents> {
  private readonly controller: TimerController
  private interval: NodeJS.Timeout | null = null
  private lastBroadcastSecond = -1

  constructor(store: DataStore) {
    super()
    this.controller = new TimerController({
      store,
      onChange: (state) => {
        this.syncTicker(state)
        this.broadcast(state)
      },
      onCompleted: (e) => this.emit('completed', e)
    })
  }

  get(): TimerState {
    return this.controller.get()
  }

  command(cmd: TimerCommand): TimerState {
    return this.controller.command(cmd)
  }

  dispose(): void {
    if (this.interval) clearInterval(this.interval)
    this.interval = null
  }

  private onTick = (): void => {
    const now = Date.now()
    if (this.controller.tick(now)) return // onChange already broadcast
    // Only broadcast when the visible second changes – keeps IPC quiet.
    const state = this.controller.get()
    const whole = Math.ceil(((state.endsAt ?? now) - now) / 1000)
    if (whole !== this.lastBroadcastSecond) this.broadcast(state)
  }

  private syncTicker(state: TimerState): void {
    if (state.status === 'running' && !this.interval) this.interval = setInterval(this.onTick, TICK_MS)
    if (state.status !== 'running' && this.interval) {
      clearInterval(this.interval)
      this.interval = null
    }
  }

  private broadcast(state: TimerState): void {
    const now = Date.now()
    this.lastBroadcastSecond = Math.ceil(((state.endsAt ?? now) - now) / 1000)
    this.emit('changed', state)
  }
}
