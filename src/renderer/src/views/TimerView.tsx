import { formatClock } from '@shared/dates'
import { tasksForList } from '@shared/selectors'
import { Icon } from '../components/Icon'
import { TimerRing } from '../components/TimerRing'
import { useRemaining, useToday } from '../lib/hooks'
import { timerCommand, useApp, useData } from '../state/store'
import { tr } from '../features/i18n'
import { TIPS } from '../features/help/tips' // feature: help

export const PHASE_LABEL = { focus: 'Focus', shortBreak: 'Short break', longBreak: 'Long break' } as const

/** Full-size Pomodoro timer. */
export function TimerView() {
  const data = useData()
  const today = useToday()
  const timer = useApp((s) => s.timer)
  const remaining = useRemaining(timer)
  if (!timer) return null

  const task = timer.taskId ? data.tasks.find((t) => t.id === timer.taskId) : undefined
  const todays = tasksForList(data, { kind: 'today' }, today)
  const candidates = task && !todays.some((t) => t.id === task.id) ? [task, ...todays] : todays
  const every = Math.max(1, data.settings.longBreakEvery)
  const dotsDone = timer.cycleCount % every

  return (
    <div className="timer-view">
      <div className="phase-tabs" role="tablist" aria-label={tr("Interval type")}>
        {(['focus', 'shortBreak', 'longBreak'] as const).map((p) => (
          <button
            key={p}
            role="tab"
            aria-selected={timer.phase === p}
            className={timer.phase === p ? 'on' : ''}
            onClick={() => void timerCommand({ type: 'start', phase: p })}
          >
            {tr(PHASE_LABEL[p])}
          </button>
        ))}
      </div>

      <TimerRing fraction={remaining / timer.durationMs} phase={timer.phase} size={320}>
        <div className="ring-time" aria-live="polite">
          {formatClock(remaining)}
        </div>
        <div className="ring-phase">{timer.status === 'paused' ? tr("Paused") : tr(PHASE_LABEL[timer.phase])}</div>
      </TimerRing>

      <div className="doing">
        {timer.phase === 'focus' ? (
          <>
            <span>{tr("You are doing")}</span>
            <select
              value={timer.taskId ?? ''}
              aria-label={tr("Task for this interval")}
              onChange={(e) => void timerCommand({ type: 'selectTask', taskId: e.target.value || null })}
            >
              <option value="">{tr("— no specific task —")}</option>
              {candidates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </>
        ) : (
          <span>{tr("Stand up, stretch, look away from the screen.")}</span>
        )}
      </div>

      <div className="timer-controls">
        <button className="icon-btn big" title={tr("Restart this interval")} aria-label={tr("Restart interval")} onClick={() => void timerCommand({ type: 'reset' })}>
          <Icon name="reset" size={22} />
        </button>
        <button
          className="play-big"
          data-tour="timer-start"
          data-tip={tr(TIPS.timerStart)}
          aria-label={timer.status === 'running' ? tr("Pause") : tr("Start")}
          onClick={() => void timerCommand({ type: 'toggle' })}
        >
          <Icon name={timer.status === 'running' ? 'pause' : 'play'} size={30} />
        </button>
        <button className="icon-btn big" title={tr("Skip to next interval")} aria-label={tr("Skip")} onClick={() => void timerCommand({ type: 'skip' })}>
          <Icon name="skip" size={20} />
        </button>
        <button className="icon-btn big" title={tr("Stop and discard")} aria-label={tr("Stop")} onClick={() => void timerCommand({ type: 'stop' })}>
          <Icon name="stop" size={18} />
        </button>
      </div>

      <div className="cycle-dots" title={tr('{done} of {every} focus intervals before a long break', { done: dotsDone, every })}>
        {Array.from({ length: every }, (_, i) => (
          <span key={i} className={i < dotsDone ? 'dot on' : 'dot'} />
        ))}
      </div>

      {task && (
        <div className="timer-task-stats">
          <Icon name="tomato" size={14} /> {task.completedPomodoros} / {task.estimatedPomodoros}{' '}{tr("pomodoros on this task")}
        </div>
      )}
    </div>
  )
}
