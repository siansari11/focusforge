import { formatDuration } from '@shared/dates'
import { achievements, currentStreak, longestStreak } from '@shared/stats'
import { Icon } from '../components/Icon'
import { useToday } from '../lib/hooks'
import { useData } from '../state/store'
import { tr } from '../features/i18n'

/**
 * Offline replacement for an online leaderboard: you compete with your own
 * history – streaks, lifetime totals and badges.
 */
export function AchievementsView() {
  const data = useData()
  const today = useToday()
  const list = achievements(data)
  const unlocked = list.filter((a) => a.unlocked).length
  const focus = data.sessions.filter((s) => s.phase === 'focus')
  const totalSeconds = focus.reduce((n, s) => n + s.seconds, 0)
  const totalPomos = focus.filter((s) => s.completed).length

  return (
    <div className="achievements-view">
      <header className="view-head">
        <div className="view-title">
          <h1>{tr("Achievements")}</h1>
          <span className="view-sub">
            {unlocked}{' '}{tr("of")}{' '}{list.length}{' '}{tr("unlocked")}
          </span>
        </div>
      </header>
      <div className="report-scroll">
        <div className="stat-tiles">
          <div className="stat-tile">
            <div className="stat-label">{tr("Current streak")}</div>
            <div className="stat-value">{currentStreak(data, today)} d</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">{tr("Longest streak")}</div>
            <div className="stat-value">{longestStreak(data)} d</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">{tr("Lifetime pomodoros")}</div>
            <div className="stat-value">{totalPomos}</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">{tr("Lifetime focus")}</div>
            <div className="stat-value">{formatDuration(totalSeconds)}</div>
          </div>
        </div>
        <ul className="badge-grid">
          {list.map((a) => (
            <li key={a.id} className={a.unlocked ? 'badge on' : 'badge'}>
              <div className="badge-icon">
                <Icon name={a.unlocked ? 'trophy' : 'tomato'} size={26} />
              </div>
              <div className="badge-text">
                <strong>{tr(a.title)}</strong>
                <span>{tr(a.description)}</span>
                <div className="bar small" aria-label={`${Math.round(a.progress * 100)}%`}>
                  <div className="bar-fill" style={{ width: `${a.progress * 100}%` }} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
