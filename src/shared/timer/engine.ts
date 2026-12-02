/**
 * Pure Pomodoro state machine.
 *
 * The engine never reads the clock or schedules anything – callers pass `now`
 * (epoch ms) in. That makes it deterministic and trivially unit-testable, and
 * lets the main process drive it with a plain `setInterval` while every window
 * renders the same broadcast state.
 *
 * Time is tracked with an absolute `endsAt` while running, so ticks that arrive
 * late (sleeping laptop, busy event loop) never cause drift.
 */
import type { PhaseCompletedEvent, Settings, TimerPhase, TimerState, ID } from '../types'

export type TimerSettings = Pick<
  Settings,
  'focusMinutes' | 'shortBreakMinutes' | 'longBreakMinutes' | 'longBreakEvery' | 'autoStartBreaks' | 'autoStartFocus'
>

export function phaseDurationMs(phase: TimerPhase, s: TimerSettings): number {
  const minutes = phase === 'focus' ? s.focusMinutes : phase === 'shortBreak' ? s.shortBreakMinutes : s.longBreakMinutes
  return Math.max(1, Math.round(minutes * 60_000))
}

export function initialTimerState(s: TimerSettings): TimerState {
  const durationMs = phaseDurationMs('focus', s)
  return { phase: 'focus', status: 'idle', durationMs, remainingMs: durationMs, endsAt: null, startedAt: null, cycleCount: 0, taskId: null }
}

/** Remaining ms at `now`, whatever the status. */
export function remainingAt(state: TimerState, now: number): number {
  return state.status === 'running' && state.endsAt !== null ? Math.max(0, state.endsAt - now) : state.remainingMs
}

/** Seconds actually elapsed in the current interval (pauses excluded). */
export function elapsedSeconds(state: TimerState, now: number): number {
  return Math.round((state.durationMs - remainingAt(state, now)) / 1000)
}

export type TimerCommand =
  | { type: 'start'; taskId?: ID | null; phase?: TimerPhase }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'toggle'; taskId?: ID | null }
  /** Rewind the current interval to its full length (stays on same phase). */
  | { type: 'reset' }
  /** Jump to the next phase without logging a completed interval. */
  | { type: 'skip' }
  /** Abandon the interval and go back to an idle focus phase. */
  | { type: 'stop' }
  | { type: 'selectTask'; taskId: ID | null }

/** Apply a user command. Pure. */
export function applyCommand(state: TimerState, cmd: TimerCommand, now: number, s: TimerSettings): TimerState {
  switch (cmd.type) {
    case 'start': {
      const phase = cmd.phase ?? (cmd.taskId !== undefined && cmd.taskId !== state.taskId ? 'focus' : state.phase)
      const switching = phase !== state.phase || (cmd.taskId !== undefined && cmd.taskId !== state.taskId)
      const durationMs = phaseDurationMs(phase, s)
      const remainingMs = switching || state.status === 'idle' ? durationMs : state.remainingMs
      return {
        ...state,
        phase,
        taskId: cmd.taskId !== undefined ? cmd.taskId : state.taskId,
        status: 'running',
        durationMs: switching || state.status === 'idle' ? durationMs : state.durationMs,
        remainingMs,
        endsAt: now + remainingMs,
        startedAt: switching || state.startedAt === null ? now : state.startedAt
      }
    }
    case 'pause':
      if (state.status !== 'running') return state
      return { ...state, status: 'paused', remainingMs: remainingAt(state, now), endsAt: null }
    case 'resume':
      if (state.status !== 'paused') return state
      return { ...state, status: 'running', endsAt: now + state.remainingMs }
    case 'toggle': {
      // ▶ on a *different* task always switches to it; otherwise play/pause.
      const sameTask = cmd.taskId === undefined || cmd.taskId === state.taskId
      if (sameTask && state.status === 'running') return applyCommand(state, { type: 'pause' }, now, s)
      if (sameTask && state.status === 'paused') return applyCommand(state, { type: 'resume' }, now, s)
      return applyCommand(state, { type: 'start', taskId: cmd.taskId, ...(sameTask ? {} : { phase: 'focus' as const }) }, now, s)
    }
    case 'reset': {
      const durationMs = phaseDurationMs(state.phase, s)
      return { ...state, status: 'idle', durationMs, remainingMs: durationMs, endsAt: null, startedAt: null }
    }
    case 'skip':
      return advance(state, now, s, false).state
    case 'stop': {
      const durationMs = phaseDurationMs('focus', s)
      return { ...state, phase: 'focus', status: 'idle', durationMs, remainingMs: durationMs, endsAt: null, startedAt: null }
    }
    case 'selectTask':
      if (state.taskId === cmd.taskId) return state
      // Changing task mid-focus restarts the interval for the new task.
      return state.status === 'idle' || state.phase !== 'focus'
        ? { ...state, taskId: cmd.taskId }
        : { ...applyCommand(state, { type: 'reset' }, now, s), taskId: cmd.taskId }
  }
}

/**
 * Advance time. Returns the new state plus any phase that just completed.
 * Call this on every tick while running.
 */
export function tick(state: TimerState, now: number, s: TimerSettings): { state: TimerState; completed: PhaseCompletedEvent | null } {
  if (state.status !== 'running' || state.endsAt === null || now < state.endsAt) {
    return { state, completed: null }
  }
  return advance(state, now, s, true)
}

/** Which phase follows `phase`, given the focus intervals done so far. */
export function nextPhaseAfter(phase: TimerPhase, cycleCountAfter: number, s: TimerSettings): TimerPhase {
  if (phase !== 'focus') return 'focus'
  return cycleCountAfter > 0 && cycleCountAfter % Math.max(1, s.longBreakEvery) === 0 ? 'longBreak' : 'shortBreak'
}

function advance(
  state: TimerState,
  now: number,
  s: TimerSettings,
  completedNaturally: boolean
): { state: TimerState; completed: PhaseCompletedEvent | null } {
  const finishedFocus = state.phase === 'focus' && completedNaturally
  let cycleCount = finishedFocus ? state.cycleCount + 1 : state.cycleCount
  const next = nextPhaseAfter(state.phase, finishedFocus ? cycleCount : state.cycleCount + (state.phase === 'focus' ? 1 : 0), s)
  if (next === 'focus' && state.phase === 'longBreak') cycleCount = 0
  const autoStart = completedNaturally && (next === 'focus' ? s.autoStartFocus : s.autoStartBreaks)
  const durationMs = phaseDurationMs(next, s)
  const startAt = completedNaturally && state.endsAt !== null ? state.endsAt : now
  return {
    state: {
      ...state,
      phase: next,
      cycleCount,
      durationMs,
      remainingMs: durationMs,
      status: autoStart ? 'running' : 'idle',
      endsAt: autoStart ? startAt + durationMs : null,
      startedAt: autoStart ? startAt : null
    },
    completed: completedNaturally ? { phase: state.phase, taskId: state.taskId, nextPhase: next } : null
  }
}
