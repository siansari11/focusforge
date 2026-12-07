import { useEffect, useRef } from 'react'
import { formatClock } from '@shared/dates'
import { ambient } from './audio/ambient'
import { playChime } from './audio/chime'
import { SyncBadge } from './components/SyncBadge'
import { Icon, type IconName } from './components/Icon'
import { Sidebar } from './components/Sidebar'
import { TaskDetail } from './components/TaskDetail'
import { useApplyTheme, useRemaining } from './lib/hooks'
import { navigate, useRoute, type Route } from './lib/router'
import { useApp } from './state/store'
import { AchievementsView } from './views/AchievementsView'
import { ProgressView } from './views/ProgressView'
import { ReportView } from './views/ReportView'
import { SettingsView } from './views/SettingsView'
import './features/features.css'
import { WebWelcome } from './views/WebWelcome'
import { WeeklySummaryView } from './features/summary/WeeklySummaryView' // feature: summary
import { TopicsView } from './features/topics/TopicsView' // feature: topics
import { SetupWizard } from './views/SetupWizard'
import { SoundsView } from './views/SoundsView'
import { TasksView } from './views/TasksView'
import { PHASE_LABEL, TimerView } from './views/TimerView'
import { setLanguage, tr } from './features/i18n'
import { TAB_TIPS } from './features/help/tips' // feature: help
import { HowToView } from './features/help/HowToView'
import { SpotlightLayer } from './features/help/Spotlight'
import { Tips } from './features/help/Tips'
import { startTour } from './features/help/tour'
import { PrivacyGuard, useMaskedTitle } from './features/privacy/privacy' // feature: privacy

const TABS: Array<{ id: Route['view'] | 'tasks'; label: string; icon: IconName; path: string }> = [
  { id: 'tasks', label: 'Tasks', icon: 'list', path: '/list/today' },
  { id: 'timer', label: 'Timer', icon: 'timer', path: '/timer' },
  { id: 'topics', label: 'Topics', icon: 'layers', path: '/topics' }, // feature: topics
  { id: 'progress', label: 'Progress', icon: 'progress', path: '/progress' },
  { id: 'report', label: 'Report', icon: 'chart', path: '/report' },
  { id: 'summary', label: 'Week', icon: 'summary', path: '/summary' }, // feature: summary
  { id: 'sounds', label: 'Sounds', icon: 'sound', path: '/sounds' },
  { id: 'achievements', label: 'Achievements', icon: 'trophy', path: '/achievements' },
  { id: 'help', label: 'How to', icon: 'help', path: '/help' }, // feature: help
  { id: 'settings', label: 'Settings', icon: 'settings', path: '/settings' }
]

export function App() {
  const data = useApp((s) => s.data)
  const timer = useApp((s) => s.timer)
  const loadError = useApp((s) => s.loadError)
  const route = useRoute()
  useApplyTheme(data?.settings.theme)
  const lastTasksPath = useRef('/list/today')

  // Remember the last task list so the "Tasks" tab returns to it.
  useEffect(() => {
    if (route.view === 'list' || route.view === 'board') lastTasksPath.current = location.hash.slice(1)
  }, [route])

  // Main process can ask us to show a route (e.g. widget → "open in app").
  useEffect(() => window.api.onNavigate((r) => navigate(r)), [])

  // In the browser there is no always-present widget window, so the app tab plays the chime.
  const chime = useRef({ enabled: true, volume: 0.6 })
  chime.current = { enabled: data?.settings.chimeEnabled ?? true, volume: data?.settings.chimeVolume ?? 0.6 }
  useEffect(() => {
    if (window.api.host === 'desktop') return
    return window.api.onPhaseCompleted((e) => {
      if (chime.current.enabled) playChime(e.phase === 'focus' ? 'toBreak' : 'toFocus', chime.current.volume)
    })
  }, [])

  // Optional: ambient sounds only while focusing.
  const onlyFocus = data?.settings.ambientOnlyDuringFocus ?? false
  useEffect(() => {
    ambient.setDucked(onlyFocus && !(timer?.phase === 'focus' && timer.status === 'running'))
  }, [onlyFocus, timer?.phase, timer?.status])

  // feature: help – guided tour once per device, after the welcome/setup screens.
  const tourDue = !!data && !data.settings.tourCompletedAt && !!data.settings.setupCompletedAt && route.view !== 'setup'
  useEffect(() => {
    if (!tourDue) return
    const id = setTimeout(startTour, 600)
    return () => clearTimeout(id)
  }, [tourDue])

  if (loadError) return <StartupError message={loadError} />
  if (!data || !timer) return <div className="loading">{tr("Loading…")}</div>

  // feature: language – everything below re-mounts when the language changes.
  const lang = data.settings.language ?? 'en'
  setLanguage(lang)

  const activeTab = route.view === 'list' || route.view === 'board' ? 'tasks' : route.view
  // First run on this computer (desktop): walk through setup before anything else.
  const showWizard = route.view === 'setup' || (window.api.host === 'desktop' && !data.settings.setupCompletedAt)

  return (
    <div className="app" key={lang}>
      <Sidebar route={route} />
      <div className="main">
        <nav className="topnav" aria-label={tr("Sections")}>
          {TABS.map((t) => (
            <button
              key={t.id}
              className={activeTab === t.id ? 'tab on' : 'tab'}
              data-tour={`tab-${t.id}`}
              data-tip={TAB_TIPS[t.id] ? tr(TAB_TIPS[t.id]) : undefined}
              aria-current={activeTab === t.id ? 'page' : undefined}
              onClick={() => navigate(t.id === 'tasks' ? lastTasksPath.current : t.path)}
            >
              <Icon name={t.icon} size={18} />
              <span>{tr(t.label)}</span>
            </button>
          ))}
          <MiniTimer />
          <SyncBadge />
        </nav>
        <main className="content">
          {route.view === 'list' || route.view === 'board' ? (
            <TasksView list={route.list} mode={route.view} />
          ) : route.view === 'timer' ? (
            <TimerView />
          ) : route.view === 'progress' ? (
            <ProgressView />
          ) : route.view === 'report' ? (
            <ReportView />
          ) : route.view === 'summary' ? (
            <WeeklySummaryView />
          ) : route.view === 'topics' ? (
            <TopicsView />
          ) : route.view === 'help' ? (
            <HowToView />
          ) : route.view === 'sounds' ? (
            <SoundsView />
          ) : route.view === 'achievements' ? (
            <AchievementsView />
          ) : (
            <SettingsView />
          )}
        </main>
      </div>
      <TaskDetail />
      {/* feature: help */}
      <Tips />
      <PrivacyGuard />
      <SpotlightLayer />
      {window.api.host === 'web' && !data.settings.setupCompletedAt && route.view !== 'setup' && <WebWelcome />}
      {showWizard && <SetupWizard key={route.view === 'setup' ? (route.step ?? '') : 'first-run'} initialStep={route.view === 'setup' ? route.step : null} />}
    </div>
  )
}

/** Shown instead of an endless "Loading…" when the window can't reach the app. */
function StartupError({ message }: { message: string }) {
  return (
    <div className="startup-error" role="alert">
      <Icon name="tomato" size={36} />
      <h1>{tr("FocusForge couldn't start properly")}</h1>
      <p>{message}</p>
      <p className="hint">
        {tr("Usually this means an older copy of FocusForge is still running in the background. Quit it from the tray icon (🍅 near the clock → Quit), then open FocusForge again. Your data is safe.")}
      </p>
      <button className="btn primary" onClick={() => location.reload()}>
        {tr("Try again")}
      </button>
    </div>
  )
}

/** Compact timer readout in the top bar, visible from every view. */
function MiniTimer() {
  const maskTitle = useMaskedTitle() // feature: privacy
  const timer = useApp((s) => s.timer)!
  const remaining = useRemaining(timer)
  const task = useApp((s) => s.data?.tasks.find((t) => t.id === timer.taskId))
  if (timer.status === 'idle') return null
  return (
    <button className={`mini-timer phase-${timer.phase}`} onClick={() => navigate('/timer')} title={task ? `${tr(PHASE_LABEL[timer.phase])}: ${maskTitle(task)}` : tr(PHASE_LABEL[timer.phase])}>
      <Icon name={timer.status === 'running' ? 'timer' : 'pause'} size={15} />
      <span className="mini-time">{formatClock(remaining)}</span>
      {task && <span className="mini-task">{maskTitle(task)}</span>}
    </button>
  )
}
