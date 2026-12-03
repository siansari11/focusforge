/**
 * The Today widget: a slim always-on-top bar at the top of the screen.
 *
 *  ┌──────────────────────────────────────────────────────────────────────┐
 *  │ ⋮⋮  🍅 Write first draft ▾            ◔ 18:42   ▶  ⏭   ⤢   –          │
 *  └──────────────────────────────────────────────────────────────────────┘
 *     └─ click to drop down today's tasks, each with its own ▶ Pomodoro button
 *
 * It shares the timer and data with the main window through the main
 * process, so starting a Pomodoro here shows up there and vice versa.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { formatClock } from '@shared/dates'
import { pomodorosOnDay, tasksForList } from '@shared/selectors'
import type { Task } from '@shared/types'
import { playChime } from '../audio/chime'
import { Icon } from '../components/Icon'
import { parseQuickAdd } from '../components/QuickAdd'
import { useApplyTheme, useRemaining, useToday } from '../lib/hooks'
import { seriesColor } from '../lib/palette'
import { dispatch, timerCommand, useApp } from '../state/store'
import { setLanguage, tr } from '../features/i18n'

const PHASE_SHORT = { focus: 'Focus', shortBreak: 'Break', longBreak: 'Long break' } as const

export function Widget({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const data = useApp((s) => s.data)
  const timer = useApp((s) => s.timer)
  const loadError = useApp((s) => s.loadError)
  const today = useToday()
  const remaining = useRemaining(timer)
  if (data) setLanguage(data.settings.language ?? 'en') // feature: language
  const [open, setOpen] = useState(defaultOpen)
  const rootRef = useRef<HTMLDivElement>(null)
  useApplyTheme(data?.settings.theme)

  // Desktop: the chime lives here because the widget window always exists.
  // (In the browser the full-app tab plays it instead – the popup is short-lived.)
  const chime = useRef({ enabled: true, volume: 0.6 })
  chime.current = { enabled: data?.settings.chimeEnabled ?? true, volume: data?.settings.chimeVolume ?? 0.6 }
  useEffect(
    () =>
      window.api.onPhaseCompleted((e) => {
        if (chime.current.enabled && window.api.host === 'desktop') playChime(e.phase === 'focus' ? 'toBreak' : 'toFocus', chime.current.volume)
      }),
    []
  )

  // Tell the main process how tall we are so the window fits the dropdown.
  useLayoutEffect(() => {
    const el = rootRef.current
    if (!el) return
    const ro = new ResizeObserver(() => window.api.setWidgetHeight(Math.ceil(el.getBoundingClientRect().height) + 12))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Close the dropdown when the user clicks elsewhere on the desktop.
  useEffect(() => {
    if (defaultOpen) return
    const onBlur = (): void => setOpen(false)
    window.addEventListener('blur', onBlur)
    return () => window.removeEventListener('blur', onBlur)
  }, [defaultOpen])

  if (loadError)
    return (
      <div ref={rootRef} className="widget">
        <div className="widget-empty">{tr("FocusForge couldn't start:")}{' '}{loadError}{tr(". Quit it from the tray and open it again.")}</div>
      </div>
    )
  if (!data || !timer) return <div ref={rootRef} className="widget" />

  const tasks = tasksForList(data, { kind: 'today' }, today)
  const current = timer.taskId ? data.tasks.find((t) => t.id === timer.taskId) : undefined
  const fraction = timer.durationMs ? remaining / timer.durationMs : 0
  const done = pomodorosOnDay(data, today)
  const running = timer.status === 'running'

  return (
    <div ref={rootRef} className={`widget phase-${timer.phase}${open ? ' open' : ''}`}>
      <div className="widget-bar">
        <span className="widget-grip" title={tr("Drag to move")}>
          <Icon name="grip" size={14} />
        </span>

        <button
          className="widget-task"
          data-testid="widget-toggle"
          aria-expanded={open}
          aria-haspopup="listbox"
          onClick={() => setOpen(!open)}
          title={current ? current.title : tr("Today's tasks")}
        >
          <Icon name="tomato" size={16} className="widget-tomato" />
          <span className="widget-task-title">
            {timer.phase !== 'focus' && timer.status !== 'idle' ? tr(PHASE_SHORT[timer.phase]) : current ? current.title : `${tr('Today')} · ${tasks.length} ${tr(tasks.length === 1 ? 'task' : 'tasks')}`}
          </span>
          <Icon name="chevronDown" size={14} className="widget-caret" />
        </button>

        <span className="widget-clock" title={`${tr(PHASE_SHORT[timer.phase])}${timer.status === 'paused' ? ` (${tr('paused')})` : ''}`}>
          <MiniRing fraction={fraction} />
          <span className={timer.status === 'idle' ? 'widget-time idle' : 'widget-time'}>{formatClock(remaining)}</span>
        </span>

        <button className="widget-btn primary" aria-label={running ? tr("Pause") : tr("Start")} title={running ? tr("Pause") : tr("Start")} onClick={() => void timerCommand({ type: 'toggle' })}>
          <Icon name={running ? 'pause' : 'play'} size={14} />
        </button>
        <button className="widget-btn" aria-label={tr("Skip to next interval")} title={tr("Skip")} onClick={() => void timerCommand({ type: 'skip' })}>
          <Icon name="skip" size={13} />
        </button>
        <button className="widget-btn" aria-label={tr("Open FocusForge")} title={tr("Open full app")} onClick={() => window.api.openMain()}>
          <Icon name="external" size={14} />
        </button>
        <button className="widget-btn" aria-label={tr("Hide widget")} title={tr("Hide (Ctrl+Alt+F to bring back)")} onClick={() => window.api.toggleWidget()}>
          <Icon name="close" size={14} />
        </button>
      </div>

      {open && (
        <div className="widget-panel" role="listbox" aria-label={tr("Today's tasks")}>
          <div className="widget-panel-head">
            <span>{tr("Today")}</span>
            <span className="widget-goal">
              {done} / {data.settings.dailyGoalPomodoros} 🍅
            </span>
          </div>
          <ul className="widget-list">
            {tasks.length === 0 && <li className="widget-empty">{tr("Nothing planned for today.")}</li>}
            {tasks.map((t) => (
              <WidgetTaskRow key={t.id} task={t} active={timer.taskId === t.id} running={running && timer.taskId === t.id && timer.phase === 'focus'} colorIndex={data.projects.find((p) => p.id === t.projectId)?.colorIndex} />
            ))}
          </ul>
          <WidgetQuickAdd today={today} />
        </div>
      )}
    </div>
  )
}

function WidgetTaskRow({ task, active, running, colorIndex }: { task: Task; active: boolean; running: boolean; colorIndex?: number }) {
  return (
    <li className={active ? 'widget-row active' : 'widget-row'} role="option" aria-selected={active}>
      <input type="checkbox" className="check" aria-label={`Complete ${task.title}`} checked={false} onChange={() => void dispatch({ type: 'task/toggleComplete', id: task.id })} />
      {colorIndex !== undefined ? <span className="project-dot" style={{ background: seriesColor(colorIndex) }} /> : <span className="project-dot inbox" />}
      <button className="widget-row-title" onClick={() => void timerCommand({ type: 'selectTask', taskId: task.id })} title={tr("Select without starting")}>
        {task.title}
      </button>
      <span className="widget-row-pomo">
        {task.completedPomodoros}/{task.estimatedPomodoros}
      </span>
      <button
        className={running ? 'widget-btn primary running' : 'widget-btn primary'}
        aria-label={running ? `Pause ${task.title}` : `Start Pomodoro for ${task.title}`}
        title={running ? tr("Pause") : tr("Start Pomodoro")}
        onClick={() => void timerCommand({ type: 'toggle', taskId: task.id })}
      >
        <Icon name={running ? 'pause' : 'play'} size={12} />
      </button>
    </li>
  )
}

function WidgetQuickAdd({ today }: { today: string }) {
  const [text, setText] = useState('')
  return (
    <div className="widget-add">
      <Icon name="plus" size={14} />
      <input
        value={text}
        placeholder={tr("Add a task for today")}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={async (e) => {
          if (e.key === 'Enter' && text.trim()) {
            const parsed = await parseQuickAdd(text)
            await dispatch({ type: 'task/add', task: { ...parsed, plannedFor: today } })
            setText('')
          }
        }}
      />
    </div>
  )
}

function MiniRing({ fraction }: { fraction: number }) {
  const r = 8
  const c = 2 * Math.PI * r
  return (
    <svg width={20} height={20} viewBox="0 0 20 20" aria-hidden className="mini-ring">
      <circle cx={10} cy={10} r={r} className="ring-track" strokeWidth={3} fill="none" />
      <circle cx={10} cy={10} r={r} className="ring-progress" strokeWidth={3} fill="none" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, fraction)))} transform="rotate(-90 10 10)" strokeLinecap="round" />
    </svg>
  )
}
