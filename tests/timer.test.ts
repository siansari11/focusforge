import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '@shared/defaults'
import { applyCommand, initialTimerState, nextPhaseAfter, remainingAt, tick, type TimerSettings } from '@shared/timer/engine'

const s: TimerSettings = { ...DEFAULT_SETTINGS, focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15, longBreakEvery: 4, autoStartBreaks: true, autoStartFocus: false }
const MIN = 60_000

describe('timer engine', () => {
  it('starts idle on a full focus interval', () => {
    const st = initialTimerState(s)
    expect(st).toMatchObject({ phase: 'focus', status: 'idle', remainingMs: 25 * MIN, cycleCount: 0 })
  })

  it('counts down from an absolute end time (no drift)', () => {
    const st = applyCommand(initialTimerState(s), { type: 'start', taskId: 't1' }, 0, s)
    expect(st.status).toBe('running')
    expect(st.taskId).toBe('t1')
    expect(remainingAt(st, 10 * MIN)).toBe(15 * MIN)
  })

  it('pauses and resumes without losing time', () => {
    let st = applyCommand(initialTimerState(s), { type: 'start' }, 0, s)
    st = applyCommand(st, { type: 'pause' }, 5 * MIN, s)
    expect(st.remainingMs).toBe(20 * MIN)
    st = applyCommand(st, { type: 'resume' }, 60 * MIN, s)
    expect(remainingAt(st, 61 * MIN)).toBe(19 * MIN)
  })

  it('toggle starts, pauses and resumes', () => {
    let st = applyCommand(initialTimerState(s), { type: 'toggle', taskId: 'a' }, 0, s)
    expect(st.status).toBe('running')
    st = applyCommand(st, { type: 'toggle' }, MIN, s)
    expect(st.status).toBe('paused')
    st = applyCommand(st, { type: 'toggle' }, 2 * MIN, s)
    expect(st.status).toBe('running')
  })

  it('toggle with a different task restarts focus for that task', () => {
    let st = applyCommand(initialTimerState(s), { type: 'start', taskId: 'a' }, 0, s)
    st = applyCommand(st, { type: 'toggle', taskId: 'b' }, 10 * MIN, s)
    expect(st).toMatchObject({ taskId: 'b', status: 'running', phase: 'focus' })
    expect(remainingAt(st, 10 * MIN)).toBe(25 * MIN)
  })

  it('completes focus → short break and auto-starts the break', () => {
    const st = applyCommand(initialTimerState(s), { type: 'start', taskId: 'x' }, 0, s)
    const { state, completed } = tick(st, 25 * MIN + 10, s)
    expect(completed).toEqual({ phase: 'focus', taskId: 'x', nextPhase: 'shortBreak' })
    expect(state).toMatchObject({ phase: 'shortBreak', status: 'running', cycleCount: 1 })
    // The break is anchored to when focus ended, not when the tick arrived.
    expect(state.endsAt).toBe(25 * MIN + 5 * MIN)
  })

  it('does not auto-start focus after a break unless enabled', () => {
    let st = applyCommand(initialTimerState(s), { type: 'start' }, 0, s)
    st = tick(st, 25 * MIN, s).state
    const after = tick(st, 30 * MIN, s)
    expect(after.completed?.phase).toBe('shortBreak')
    expect(after.state).toMatchObject({ phase: 'focus', status: 'idle' })
    const auto = tick(st, 30 * MIN, { ...s, autoStartFocus: true })
    expect(auto.state.status).toBe('running')
  })

  it('takes a long break after every N focus intervals and then resets the cycle', () => {
    expect(nextPhaseAfter('focus', 1, s)).toBe('shortBreak')
    expect(nextPhaseAfter('focus', 4, s)).toBe('longBreak')
    expect(nextPhaseAfter('longBreak', 4, s)).toBe('focus')

    let st = initialTimerState(s)
    let now = 0
    const fast = { ...s, autoStartFocus: true }
    st = applyCommand(st, { type: 'start' }, now, fast)
    const phases: string[] = []
    for (let i = 0; i < 9; i++) {
      now = st.endsAt!
      const r = tick(st, now, fast)
      phases.push(r.completed!.phase)
      st = r.state
    }
    expect(phases).toEqual(['focus', 'shortBreak', 'focus', 'shortBreak', 'focus', 'shortBreak', 'focus', 'longBreak', 'focus'])
    expect(st.cycleCount).toBe(1)
  })

  it('skip moves on without reporting a completion', () => {
    const st = applyCommand(initialTimerState(s), { type: 'start' }, 0, s)
    const skipped = applyCommand(st, { type: 'skip' }, MIN, s)
    expect(skipped).toMatchObject({ phase: 'shortBreak', status: 'idle', cycleCount: 0 })
  })

  it('stop returns to an idle focus interval but keeps the task', () => {
    let st = applyCommand(initialTimerState(s), { type: 'start', taskId: 'k' }, 0, s)
    st = applyCommand(st, { type: 'stop' }, MIN, s)
    expect(st).toMatchObject({ phase: 'focus', status: 'idle', remainingMs: 25 * MIN, taskId: 'k' })
  })

  it('ignores ticks before the end', () => {
    const st = applyCommand(initialTimerState(s), { type: 'start' }, 0, s)
    expect(tick(st, MIN, s).completed).toBeNull()
  })
})
