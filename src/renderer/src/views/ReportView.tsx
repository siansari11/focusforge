/**
 * Productivity report: totals, focus over time, time by task / project and the
 * hours of the day you focus best. All numbers come from `@shared/stats`.
 */
import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatDay, formatDuration } from '@shared/dates'
import { breakdown, currentStreak, dailySeries, hourlySeries, rangeFromPreset, summarize, type RangePreset, type Slice } from '@shared/stats'
import { Icon } from '../components/Icon'
import { useApplyTheme, useToday } from '../lib/hooks'
import { seriesColor } from '../lib/palette'
import { useData } from '../state/store'
import { tr } from '../features/i18n'

const PRESETS: Array<{ id: RangePreset; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: '90d', label: '90 days' },
  { id: 'all', label: 'All time' }
]

export function useChartInk(): { grid: string; axis: string; text: string; bar: string; surface: string } {
  const theme = useApplyTheme(useData().settings.theme)
  return theme === 'dark'
    ? { grid: '#303030', axis: '#474747', text: '#9c9c9c', bar: '#338ced', surface: '#232326' }
    : { grid: '#e7e7e7', axis: '#c2c2c2', text: '#666666', bar: '#257de0', surface: '#ffffff' }
}

export function ReportView() {
  const data = useData()
  const today = useToday()
  const ink = useChartInk()
  const [preset, setPreset] = useState<RangePreset>('7d')
  const range = useMemo(() => rangeFromPreset(preset, data, today), [preset, data, today])
  const summary = summarize(data, range)
  const daily = dailySeries(data, range)
  const byTask = breakdown(data, range, 'task')
  const byProject = breakdown(data, range, 'project')
  const hourly = hourlySeries(data, range).filter((h) => h.hour >= 5 && h.hour <= 23)
  const streak = currentStreak(data, today)

  const tooltipStyle = { background: ink.surface, border: `1px solid ${ink.grid}`, borderRadius: 8, fontSize: 12 }

  return (
    <div className="report-view">
      <header className="view-head">
        <div className="view-title">
          <h1>{tr("Report")}</h1>
          <span className="view-sub">
            {range.start === range.end ? formatDay(range.start, { weekday: 'long', month: 'long', day: 'numeric' }) : `${formatDay(range.start)} – ${formatDay(range.end)}`}
          </span>
        </div>
        <div className="segmented" role="tablist" aria-label={tr("Date range")}>
          {PRESETS.map((p) => (
            <button key={p.id} role="tab" aria-selected={preset === p.id} className={preset === p.id ? 'on' : ''} onClick={() => setPreset(p.id)}>
              {tr(p.label)}
            </button>
          ))}
        </div>
      </header>

      <div className="report-scroll">
        <div className="stat-tiles">
          <Stat label={tr("Focused time")} value={formatDuration(summary.focusSeconds)} icon="timer" />
          <Stat label={tr("Pomodoros")} value={String(summary.pomodoros)} icon="tomato" />
          <Stat label={tr("Tasks completed")} value={String(summary.tasksCompleted)} icon="check" />
          <Stat label={tr("Avg / active day")} value={summary.avgPerActiveDay.toFixed(1)} icon="chart" />
          <Stat label={tr("Current streak")} value={`${streak} day${streak === 1 ? '' : 's'}`} icon="today" />
        </div>

        {summary.focusSeconds === 0 ? (
          <div className="empty">
            <Icon name="chart" size={28} />
            <p>{tr("No focus sessions in this range yet. Start a Pomodoro to fill this report.")}</p>
          </div>
        ) : (
          <div className="chart-grid">
            {daily.length > 1 && (
              <ChartCard title={tr("Focus minutes per day")} wide>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={daily} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={ink.grid} />
                    <XAxis dataKey="day" tickFormatter={(d: string) => formatDay(d)} stroke={ink.axis} tick={{ fill: ink.text, fontSize: 11 }} tickLine={false} minTickGap={12} />
                    <YAxis stroke={ink.axis} tick={{ fill: ink.text, fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip
                      cursor={{ fill: ink.grid, opacity: 0.5 }}
                      contentStyle={tooltipStyle}
                      labelFormatter={(d: string) => formatDay(d, { weekday: 'short', month: 'short', day: 'numeric' })}
                      formatter={(v: number, _n, item) => [`${v} min · ${item.payload.pomodoros} 🍅`, 'Focus']}
                    />
                    <Bar dataKey="minutes" fill={ink.bar} radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            )}

            <ChartCard title={tr("Time by task")}>
              <RankedBars slices={byTask} />
            </ChartCard>
            <ChartCard title={tr("Time by project")}>
              <RankedBars slices={byProject} />
            </ChartCard>

            <ChartCard title={tr("Completed intervals by hour of day")} wide>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={hourly} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={ink.grid} />
                  <XAxis dataKey="hour" tickFormatter={(h: number) => `${String(h).padStart(2, '0')}:00`} stroke={ink.axis} tick={{ fill: ink.text, fontSize: 11 }} tickLine={false} interval={1} />
                  <YAxis stroke={ink.axis} tick={{ fill: ink.text, fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip
                    cursor={{ fill: ink.grid, opacity: 0.5 }}
                    contentStyle={tooltipStyle}
                    labelFormatter={(h: number) => `${String(h).padStart(2, '0')}:00 – ${String(h + 1).padStart(2, '0')}:00`}
                    formatter={(v: number, _n, item) => [`${v} 🍅 · ${item.payload.minutes} min`, 'Intervals']}
                  />
                  <Bar dataKey="pomodoros" fill={ink.bar} radius={[4, 4, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        )}
      </div>
    </div>
  )
}

export function Stat({ label, value, icon }: { label: string; value: string; icon: 'timer' | 'tomato' | 'check' | 'chart' | 'today' }) {
  return (
    <div className="stat-tile">
      <div className="stat-label">
        <Icon name={icon} size={14} /> {label}
      </div>
      <div className="stat-value">{value}</div>
    </div>
  )
}

export function ChartCard({ title, wide, children }: { title: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <section className={wide ? 'chart-card wide' : 'chart-card'}>
      <h2>{title}</h2>
      {children}
    </section>
  )
}

/**
 * Ranked horizontal bars with direct labels – easier to compare than a pie,
 * and every value is readable without hovering.
 */
export function RankedBars({ slices }: { slices: Slice[] }) {
  const max = Math.max(1, ...slices.map((s) => s.seconds))
  const total = slices.reduce((n, s) => n + s.seconds, 0)
  return (
    <ul className="ranked">
      {slices.map((s) => (
        <li key={s.id} title={`${tr(s.label)}: ${formatDuration(s.seconds)}, ${s.pomodoros} ${tr('Pomodoros')}`}>
          <div className="ranked-label">
            <span className="project-dot" style={{ background: seriesColor(s.colorIndex) }} />
            <span className="ranked-name">{tr(s.label)}</span>
            <span className="ranked-value">
              {formatDuration(s.seconds)} · {Math.round((s.seconds / total) * 100)}%
            </span>
          </div>
          <div className="ranked-track">
            <span className="ranked-fill" style={{ width: `${(s.seconds / max) * 100}%`, background: seriesColor(s.colorIndex) }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
