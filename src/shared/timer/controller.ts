/**
 * Turns the pure timer engine into application behaviour: logs focus
 * sessions, reacts to data changes and reports completions. Has no clock or
 * scheduler of its own – the host (Electron interval / extension alarm) calls
 * {@link TimerController.tick}.
 */
import type { AppStore } from '../host/appStore'
import type { PhaseCompletedEvent, TimerState } from '../types'
import { applyCommand, elapsedSeconds, initialTimerState, tick, type TimerCommand } from './engine'

/** Partial focus intervals shorter than this are not logged. */
export const MIN_PARTIAL_SECONDS = 60

export interface TimerControllerOptions {
  store: AppStore
  initial?: TimerState | null
  onChange: (state: TimerState) => void
  onCompleted: (event: PhaseCompletedEvent) => void
}

export class TimerController {
  private state: TimerState

  constructor(private readonly opts: TimerControllerOptions) {
    this.state = opts.initial ?? initialTimerState(opts.store.get().settings)
    opts.store.subscribe((data, _source, action) => {
      // Duration settings changed while idle → reflect them immediately.
      if (action?.type === 'settings/update' && this.state.status === 'idle') {
        this.set(applyCommand(this.state, { type: 'reset' }, Date.now(), data.settings))
      }
      // A deleted task can't stay selected.
      if (this.state.taskId && !data.tasks.some((t) => t.id === this.state.taskId)) {
        this.set({ ...this.state, taskId: null })
      }
    })
  }

  private get settings() {
    return this.opts.store.get().settings
  }

  get(): TimerState {
    return this.state
  }

  command(cmd: TimerCommand, now = Date.now()): TimerState {
    if (this.abandonsFocus(cmd)) this.logPartial(now)
    this.set(applyCommand(this.state, cmd, now, this.settings))
    return this.state
  }

  /** Advance time; returns true if an interval completed. */
  tick(now = Date.now()): boolean {
    const before = this.state
    const { state, completed } = tick(before, now, this.settings)
    if (!completed) return false
    const endedAt = before.endsAt ?? now
    this.record(before, before.startedAt ?? endedAt - before.durationMs, endedAt, Math.round(before.durationMs / 1000), true)
    this.set(state)
    this.opts.onCompleted(completed)
    // With very short intervals several may have elapsed (e.g. after sleep).
    if (state.status === 'running' && state.endsAt !== null && now >= state.endsAt) this.tick(now)
    return true
  }

  private set(state: TimerState): void {
    this.state = state
    this.opts.onChange(state)
  }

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
    const task = state.taskId ? this.opts.store.get().tasks.find((t) => t.id === state.taskId) : undefined
    this.opts.store.dispatch({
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
}
