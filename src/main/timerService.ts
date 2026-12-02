/**
 * Drives the pure timer engine in real time and turns its output into side
 * effects: logging sessions, notifications and broadcasting state.
 *
 * Living in the main process means the timer keeps running when every window
 * is hidden, and the main window and the widget always agree.
 */
import { EventEmitter } from 'node:events'
import { applyCommand, elapsedSeconds, initialTimerState, tick, type TimerCommand } from '@shared/timer/engine'
import type { PhaseCompletedEvent, TimerState } from '@shared/types'
import type { DataStore } from './store'

/** Partial focus intervals shorter than this are not logged. */
const MIN_PARTIAL_SECONDS = 60
const TICK_MS = 250

export interface TimerServiceEvents {
  changed: [state: TimerState]
  completed: [event: PhaseCompletedEvent]
}

export class TimerService extends EventEmitter<TimerServiceEvents> {
  private state: TimerState
  private interval: NodeJS.Timeout | null = null
  private lastBroadcastSecond = -1

  constructor(private readonly store: DataStore) {
    super()
    this.state = initialTimerState(store.get().settings)
    // Duration settings changed while idle → reflect them immediately.
    store.on('changed', (_data, action) => {
      if (action.type === 'settings/update' && this.state.status === 'idle') {
        this.state = applyCommand(this.state, { type: 'reset' }, Date.now(), this.settings)
        this.broadcast()
      }
      // A deleted task can't stay selected.
      if (action.type === 'task/delete' || action.type === 'data/replace') {
        if (this.state.taskId && !store.get().tasks.some((t) => t.id === this.state.taskId)) {
          this.state = { ...this.state, taskId: null }
          this.broadcast()
        }
      }
    })
  }

  private get settings() {
    return this.store.get().settings
  }

  get(): TimerState {
    return this.state
  }

  command(cmd: TimerCommand): TimerState {
    const now = Date.now()
    if (this.abandonsFocus(cmd)) this.logPartial(now)
    this.state = applyCommand(this.state, cmd, now, this.settings)
    this.syncTicker()
    this.broadcast()
    return this.state
  }

  dispose(): void {
    if (this.interval) clearInterval(this.interval)
    this.interval = null
  }

  /* --------------------------------------------------------------------- */

  /** Commands that throw away time already spent in a focus interval. */
  private abandonsFocus(cmd: TimerCommand): boolean {
    if (this.state.phase !== 'focus' || this.state.status === 'idle') return false
    if (cmd.type === 'stop' || cmd.type === 'reset' || cmd.type === 'skip') return true
    if (cmd.type === 'selectTask') return cmd.taskId !== this.state.taskId
    if (cmd.type === 'toggle') return cmd.taskId !== undefined && cmd.taskId !== this.state.taskId
    if (cmd.type === 'start') {
      return (cmd.taskId !== undefined && cmd.taskId !== this.state.taskId) || (cmd.phase !== undefined && cmd.phase !== this.state.phase)
    }
    return false
  }

  private logPartial(now: number): void {
    const seconds = elapsedSeconds(this.state, now)
    if (seconds < MIN_PARTIAL_SECONDS || this.state.startedAt === null) return
    this.record(this.state, this.state.startedAt, now, seconds, false)
  }

  private record(state: TimerState, startedAt: number, endedAt: number, seconds: number, completed: boolean): void {
    const task = state.taskId ? this.store.get().tasks.find((t) => t.id === state.taskId) : undefined
    this.store.dispatch({
      type: 'session/record',
      session: {
        phase: state.phase,
        taskId: task?.id ?? null,
        projectId: task?.projectId ?? null,
        startedAt: new Date(startedAt).toISOString(),
        endedAt: new Date(endedAt).toISOString(),
        seconds,
        completed
      }
    })
  }

  private onTick = (): void => {
    const now = Date.now()
    const before = this.state
    const { state, completed } = tick(before, now, this.settings)
    this.state = state
    if (completed) {
      const endedAt = before.endsAt ?? now
      this.record(before, before.startedAt ?? endedAt - before.durationMs, endedAt, Math.round(before.durationMs / 1000), true)
      this.emit('completed', completed)
      this.syncTicker()
      this.broadcast()
      return
    }
    // Only broadcast when the visible second changes – keeps IPC quiet.
    const whole = Math.ceil(((state.endsAt ?? now) - now) / 1000)
    if (whole !== this.lastBroadcastSecond) this.broadcast()
  }

  private syncTicker(): void {
    if (this.state.status === 'running' && !this.interval) this.interval = setInterval(this.onTick, TICK_MS)
    if (this.state.status !== 'running' && this.interval) {
      clearInterval(this.interval)
      this.interval = null
    }
  }

  private broadcast(): void {
    const now = Date.now()
    this.lastBroadcastSecond = Math.ceil(((this.state.endsAt ?? now) - now) / 1000)
    this.emit('changed', this.state)
  }
}
