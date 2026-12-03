/**
 * Feature: weekly summary page (#/summary).
 * Written recap + charts for one week; arrows step through earlier weeks.
 * All numbers come from `@shared/features/weeklySummary`.
 */
import { useState } from 'react'
import { addDays, formatDay } from '@shared/dates'
import { weekStart, weeklySummary } from '@shared/features/weeklySummary'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Icon } from '../../components/Icon'
import { useToday } from '../../lib/hooks'
import { useApp, useData } from '../../state/store'
import { ChartCard, RankedBars, Stat, useChartInk } from '../../views/ReportView'
import { formatReminder } from '../reminders/ReminderField'

export function WeeklySummaryView() {
  const data = useData()
  const today = useToday()
  const select = useApp((s) => s.select)
  const ink = useChartInk()
  const [anchor, setAnchor] = useState(today)
  const w = weeklySummary(data, anchor, today)
  const thisWeek = weekStart(today) === w.start
  const tooltipStyle = { background: ink.surface, border: `1px solid ${ink.grid}`, borderRadius: 8, fontSize: 12 }
  const copyText = (): void => void navigator.clipboard?.writeText(`Week ${formatDay(w.start)} – ${formatDay(w.end)}\n\n${w.text.join('\n')}`)

  return (
    <div className="report-view summary-view">
      <header className="view-head">
        <div className="view-title">
          <h1>Weekly summary</h1>
          <span className="view-sub">
            {formatDay(w.start, { day: 'numeric', month: 'short' })} – {formatDay(w.end, { day: 'numeric', month: 'short', year: 'numeric' })}
          </span>
        </div>
        <div className="btn-row week-nav">
          <button className="btn small" aria-label="Previous week" onClick={() => setAnchor(addDays(w.start, -7))}>
            ‹ Previous
          </button>
          <button className="btn small" disabled={thisWeek} onClick={() => setAnchor(today)}>
            This week
          </button>
          <button className="btn small" aria-label="Next week" disabled={thisWeek} onClick={() => setAnchor(addDays(w.start, 7))}>
            Next ›
          </button>
        </div>
      </header>

      <div className="report-scroll">
        <section className="summary-text chart-card wide">
          <div className="summary-text-head">
            <h2>In short</h2>
            <button className="btn small" onClick={copyText} title="Copy the written summary">
              Copy
            </button>
          </div>
          <ul>
            {w.text.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>

        <div className="stat-tiles">
          <Stat label="Tasks done" value={`${w.completed.length}`} icon="check" />
          <Stat label="Focus time" value={w.focusMinutes >= 60 ? `${Math.floor(w.focusMinutes / 60)} h ${w.focusMinutes % 60} m` : `${w.focusMinutes} min`} icon="timer" />
          <Stat label="Pomodoros" value={`${w.pomodoros}`} icon="tomato" />
          <Stat label="New tasks" value={`${w.added}`} icon="chart" />
        </div>

        <div className="chart-grid">
          <ChartCard title="Tasks finished per day">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={w.daily} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={ink.grid} />
                <XAxis dataKey="label" stroke={ink.axis} tick={{ fill: ink.text, fontSize: 11 }} tickLine={false} />
                <YAxis stroke={ink.axis} tick={{ fill: ink.text, fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip cursor={{ fill: ink.grid, opacity: 0.5 }} contentStyle={tooltipStyle} formatter={(v: number) => [`${v}`, 'Finished']} />
                <Bar dataKey="completed" fill="#22a06b" radius={[4, 4, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Focus minutes per day">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={w.daily} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={ink.grid} />
                <XAxis dataKey="label" stroke={ink.axis} tick={{ fill: ink.text, fontSize: 11 }} tickLine={false} />
                <YAxis stroke={ink.axis} tick={{ fill: ink.text, fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip cursor={{ fill: ink.grid, opacity: 0.5 }} contentStyle={tooltipStyle} formatter={(v: number) => [`${v} min`, 'Focus']} />
                <Bar dataKey="minutes" fill={ink.bar} radius={[4, 4, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard title="Time by project">
            {w.byProject.length ? <RankedBars slices={w.byProject} /> : <p className="hint">No focus time logged.</p>}
          </ChartCard>

          <ChartCard title="Open tasks by status (now)">
            <ul className="status-bars">
              {w.openByStatus.map((s) => {
                const max = Math.max(1, ...w.openByStatus.map((x) => x.count))
                return (
                  <li key={s.status}>
                    <span className="status-bars-label">{s.label}</span>
                    <span className="status-bars-track">
                      <span className={`status-bars-fill status-${s.status}`} style={{ width: `${(s.count / max) * 100}%` }} />
                    </span>
                    <span className="status-bars-n">{s.count}</span>
                  </li>
                )
              })}
            </ul>
          </ChartCard>

          <ChartCard title={`Finished this week (${w.completed.length})`}>
            {w.completed.length ? (
              <ul className="summary-list">
                {w.completed.map((t) => (
                  <li key={t.id}>
                    <button className="link-btn" onClick={() => select(t.id)}>
                      <Icon name="check" size={12} /> {t.title}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="hint">Nothing marked done yet.</p>
            )}
          </ChartCard>

          <ChartCard title={`Waiting & blocked (${w.waitingOrBlocked.length})`}>
            {w.waitingOrBlocked.length ? (
              <ul className="summary-list">
                {w.waitingOrBlocked.map((t) => (
                  <li key={t.id}>
                    <button className="link-btn" onClick={() => select(t.id)}>
                      {t.status === 'blocked' ? '⛔' : '⏳'} {t.title}
                      {t.statusNote && <span className="hint"> – {t.statusNote}</span>}
                      {t.remindAt && <span className="hint"> · follow up {formatReminder(t.remindAt)}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="hint">Nothing waiting or blocked.</p>
            )}
          </ChartCard>

          {w.byTopic.length > 0 && (
            <ChartCard title="Done by topic">
              <ul className="summary-list">
                {w.byTopic.map((t) => (
                  <li key={t.title}>
                    {t.title} <strong>{t.count}</strong>
                  </li>
                ))}
              </ul>
            </ChartCard>
          )}
        </div>
      </div>
    </div>
  )
}
