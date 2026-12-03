/**
 * Parallel progress chart.
 *
 * Every project – and, expanded, every task in it – is a horizontal bar laid
 * out in parallel on a shared timeline (start → deadline). The filled part of
 * each bar is the progress (see `@shared/progress`), so you can compare at a
 * glance which streams of work are ahead, behind or overdue.
 *
 * Three ways to read the same rows:
 *   Timeline     – Gantt-style bars on a calendar
 *   Side by side – parallel progress bars without the calendar
 *   Table        – the numbers, for screen readers and exact values
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { addDays, diffDays, formatDay, parseISODate } from '@shared/dates'
import { buildProgressRows, timelineBounds, type ProgressRow } from '@shared/progress'
import { Icon } from '../components/Icon'
import { useToday } from '../lib/hooks'
import { seriesColor } from '../lib/palette'
import { listPath, navigate } from '../lib/router'
import { useApp, useData } from '../state/store'
import { tr } from '../features/i18n'

type Mode = 'timeline' | 'bars' | 'table'
type Zoom = 'day' | 'week' | 'month'
const PX_PER_DAY: Record<Zoom, number> = { day: 36, week: 14, month: 5 }
const ROW_H = 34
const LABEL_W = 260

const pct = (n: number): string => `${Math.round(n * 100)}%`

export function ProgressView() {
  const data = useData()
  const today = useToday()
  const [mode, setMode] = useState<Mode>('timeline')
  const [zoom, setZoom] = useState<Zoom>('day')
  const [showDone, setShowDone] = useState(false)
  const [showInbox, setShowInbox] = useState(true)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())

  const groups = useMemo(
    () => buildProgressRows(data, { includeCompletedProjects: showDone, includeInbox: showInbox, today }),
    [data, showDone, showInbox, today]
  )

  const toggle = (id: string): void =>
    setCollapsed((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const overall = groups.length ? groups.reduce((n, g) => n + g.project.progress, 0) / groups.length : 0

  return (
    <div className="progress-view">
      <header className="view-head">
        <div className="view-title">
          <h1>{tr("Progress")}</h1>
          <span className="view-sub">
            {groups.length} {groups.length === 1 ? 'stream' : 'streams'}{' '}{tr("in parallel · average")}{' '}{pct(overall)}{' '}{tr("complete")}
          </span>
        </div>
        <div className="segmented" role="tablist" aria-label={tr("Chart type")}>
          {(['timeline', 'bars', 'table'] as const).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
              {m === 'timeline' ? tr("Timeline") : m === 'bars' ? tr("Side by side") : tr("Table")}
            </button>
          ))}
        </div>
      </header>

      <div className="chart-filters">
        {mode === 'timeline' && (
          <div className="segmented small" role="group" aria-label={tr("Zoom")}>
            {(['day', 'week', 'month'] as const).map((z) => (
              <button key={z} className={zoom === z ? 'on' : ''} onClick={() => setZoom(z)}>
                {z === 'day' ? tr("Days") : z === 'week' ? tr("Weeks") : tr("Months")}
              </button>
            ))}
          </div>
        )}
        <label className="toggle-row">
          <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />{' '}{tr("Completed projects")}
        </label>
        <label className="toggle-row">
          <input type="checkbox" checked={showInbox} onChange={(e) => setShowInbox(e.target.checked)} />{' '}{tr("Inbox tasks")}
        </label>
        <span className="legend">
          <span className="legend-item">
            <span className="legend-swatch filled" />{' '}{tr("done")}
          </span>
          <span className="legend-item">
            <span className="legend-swatch track" />{' '}{tr("remaining")}
          </span>
          <span className="legend-item">
            <span className="legend-today" />{' '}{tr("today")}
          </span>
          <span className="legend-item overdue-text">{tr("● overdue")}</span>
        </span>
      </div>

      {groups.length === 0 ? (
        <div className="empty">
          <Icon name="progress" size={28} />
          <p>{tr("Create a project or add tasks to see their progress side by side.")}</p>
        </div>
      ) : mode === 'timeline' ? (
        <Timeline groups={groups} today={today} zoom={zoom} collapsed={collapsed} onToggle={toggle} />
      ) : mode === 'bars' ? (
        <ParallelBars groups={groups} collapsed={collapsed} onToggle={toggle} />
      ) : (
        <ProgressTable groups={groups} />
      )}
    </div>
  )
}

type Groups = ReturnType<typeof buildProgressRows>

function openRow(row: ProgressRow, select: (id: string) => void): void {
  if (row.kind === 'task') select(row.id)
  else if (row.projectId) navigate(listPath({ kind: 'project', projectId: row.projectId }))
  else navigate('/list/inbox')
}

/* ------------------------------------------------------------------------- */

interface Tip {
  row: ProgressRow
  x: number
  y: number
}

function Tooltip({ tip }: { tip: Tip | null }) {
  if (!tip) return null
  const r = tip.row
  return (
    <div className="chart-tip" style={{ left: tip.x + 14, top: tip.y + 14 }} role="tooltip">
      <div className="tip-title">
        <span className="project-dot" style={{ background: seriesColor(r.colorIndex) }} />
        {r.label}
      </div>
      <div className="tip-row">
        <span>{tr("Progress")}</span>
        <strong>{pct(r.progress)}</strong>
      </div>
      <div className="tip-row">
        <span>{r.kind === 'project' ? tr("Tasks done") : r.total > 1 ? tr("Sub-tasks done") : tr("Status")}</span>
        <strong>{r.kind === 'task' && r.total === 1 ? (r.done ? tr("Done") : tr("Open")) : `${r.done} / ${r.total}`}</strong>
      </div>
      <div className="tip-row">
        <span>{tr("Pomodoros")}</span>
        <strong>
          {r.pomodoros.done} / {r.pomodoros.estimated}
        </strong>
      </div>
      <div className="tip-row">
        <span>{tr("Window")}</span>
        <strong>
          {formatDay(r.span.start)} – {formatDay(r.span.end)}
        </strong>
      </div>
      {r.overdue && <div className="tip-warn">{tr("● Overdue")}</div>}
    </div>
  )
}

function Timeline({ groups, today, zoom, collapsed, onToggle }: { groups: Groups; today: string; zoom: Zoom; collapsed: Set<string>; onToggle: (id: string) => void }) {
  const select = useApp((s) => s.select)
  const scroller = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<Tip | null>(null)
  const bounds = timelineBounds(groups, today)
  const ppd = PX_PER_DAY[zoom]
  // Always show at least ~ a screen's worth of calendar.
  const minDays = Math.ceil(1100 / ppd)
  const days = Math.max(diffDays(bounds.start, bounds.end) + 1, minDays)
  const width = days * ppd
  const x = (day: string): number => diffDays(bounds.start, day) * ppd

  const rows: ProgressRow[] = []
  for (const g of groups) {
    rows.push(g.project)
    if (!collapsed.has(g.project.id)) rows.push(...g.tasks)
  }

  // Scroll so "today" is visible on first render / zoom change.
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = Math.max(0, x(today) - (el.clientWidth - LABEL_W) / 3)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom])

  const ticks = useMemo(() => {
    const out: Array<{ day: string; label: string; major: boolean }> = []
    for (let i = 0; i < days; i++) {
      const day = addDays(bounds.start, i)
      const d = parseISODate(day)
      if (zoom === 'day') out.push({ day, label: String(d.getDate()), major: d.getDate() === 1 || i === 0 })
      else if (zoom === 'week' && d.getDay() === 1) out.push({ day, label: formatDay(day), major: d.getDate() <= 7 })
      else if (zoom === 'month' && d.getDate() === 1) out.push({ day, label: d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' }), major: true })
    }
    return out
  }, [bounds.start, days, zoom])

  const months = useMemo(() => {
    if (zoom === 'month') return []
    const out: Array<{ day: string; label: string }> = []
    for (let i = 0; i < days; i++) {
      const day = addDays(bounds.start, i)
      const d = parseISODate(day)
      if (i === 0 || d.getDate() === 1) out.push({ day, label: d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) })
    }
    return out
  }, [bounds.start, days, zoom])

  return (
    <div className="timeline" ref={scroller} onMouseLeave={() => setTip(null)}>
      <div className="timeline-inner" style={{ width: LABEL_W + width }}>
        <div className="timeline-header" style={{ height: 46 }}>
          <div className="timeline-corner" style={{ width: LABEL_W }}>
            {tr("Project / task")}
          </div>
          <div className="timeline-scale" style={{ width }}>
            {months.map((m) => (
              <span key={m.day} className="month-label" style={{ left: x(m.day) }}>
                {tr(m.label)}
              </span>
            ))}
            {ticks.map((t) => (
              <span key={t.day} className={`tick-label${t.major ? ' major' : ''}${t.day === today ? ' is-today' : ''}`} style={{ left: x(t.day) + (zoom === 'day' ? ppd / 2 : 0) }}>
                {tr(t.label)}
              </span>
            ))}
          </div>
        </div>

        <div className="timeline-body" style={{ height: rows.length * ROW_H }}>
          {/* grid */}
          <div className="timeline-grid" style={{ left: LABEL_W, width }}>
            {ticks.map((t) => (
              <span key={t.day} className={t.major ? 'grid-line major' : 'grid-line'} style={{ left: x(t.day) }} />
            ))}
            {zoom === 'day' &&
              Array.from({ length: days }, (_, i) => {
                const d = parseISODate(addDays(bounds.start, i)).getDay()
                return d === 0 || d === 6 ? <span key={i} className="weekend" style={{ left: i * ppd, width: ppd }} /> : null
              })}
            <span className="today-line" style={{ left: x(today) + (zoom === 'day' ? ppd / 2 : 0) }} title={tr("Today")} />
          </div>

          {rows.map((r, i) => {
            const left = x(r.span.start)
            const w = Math.max(ppd, (diffDays(r.span.start, r.span.end) + 1) * ppd)
            const color = seriesColor(r.colorIndex)
            return (
              <div key={`${r.kind}-${r.id}`} className={`timeline-row ${r.kind}`} style={{ top: i * ROW_H, height: ROW_H }}>
                <div className="timeline-label" style={{ width: LABEL_W }}>
                  {r.kind === 'project' ? (
                    <button className="icon-btn tiny" aria-label={collapsed.has(r.id) ? tr("Expand") : tr("Collapse")} onClick={() => onToggle(r.id)}>
                      <Icon name={collapsed.has(r.id) ? 'chevronRight' : 'chevronDown'} size={14} />
                    </button>
                  ) : (
                    <span className="tiny-spacer" />
                  )}
                  <span className="project-dot" style={{ background: color }} />
                  <button className="link-btn" onClick={() => openRow(r, select)} title={r.label}>
                    {r.label}
                  </button>
                  {r.overdue && <span className="overdue-dot" title={tr("Overdue")} />}
                </div>
                <div
                  className={`gantt-bar ${r.kind}${r.overdue ? ' overdue' : ''}`}
                  style={{ left: LABEL_W + left, width: w, ['--bar' as string]: color }}
                  onMouseMove={(e) => setTip({ row: r, x: e.clientX, y: e.clientY })}
                  onMouseLeave={() => setTip(null)}
                  onClick={() => openRow(r, select)}
                  role="img"
                  aria-label={`${r.label}: ${pct(r.progress)} complete, ${formatDay(r.span.start)} to ${formatDay(r.span.end)}`}
                >
                  <span className="gantt-fill" style={{ width: `${r.progress * 100}%` }} />
                </div>
                <span className="gantt-pct" style={{ left: LABEL_W + left + w + 6 }}>
                  {pct(r.progress)}
                </span>
              </div>
            )
          })}
        </div>
      </div>
      <Tooltip tip={tip} />
    </div>
  )
}

function ParallelBars({ groups, collapsed, onToggle }: { groups: Groups; collapsed: Set<string>; onToggle: (id: string) => void }) {
  const select = useApp((s) => s.select)
  const [tip, setTip] = useState<Tip | null>(null)
  return (
    <div className="parallel-bars" onMouseLeave={() => setTip(null)}>
      {groups.map((g) => (
        <section key={g.project.id} className="pbar-group">
          <BarRow row={g.project} onTip={setTip} onOpen={() => openRow(g.project, select)} expander={() => onToggle(g.project.id)} expanded={!collapsed.has(g.project.id)} />
          {!collapsed.has(g.project.id) && g.tasks.map((t) => <BarRow key={t.id} row={t} onTip={setTip} onOpen={() => openRow(t, select)} />)}
        </section>
      ))}
      <Tooltip tip={tip} />
    </div>
  )
}

function BarRow({ row, onTip, onOpen, expander, expanded }: { row: ProgressRow; onTip: (t: Tip | null) => void; onOpen: () => void; expander?: () => void; expanded?: boolean }) {
  const color = seriesColor(row.colorIndex)
  return (
    <div className={`pbar-row ${row.kind}`}>
      <div className="pbar-label">
        {expander ? (
          <button className="icon-btn tiny" onClick={expander} aria-label={expanded ? tr("Collapse") : tr("Expand")}>
            <Icon name={expanded ? 'chevronDown' : 'chevronRight'} size={14} />
          </button>
        ) : (
          <span className="tiny-spacer" />
        )}
        <span className="project-dot" style={{ background: color }} />
        <button className="link-btn" onClick={onOpen} title={row.label}>
          {row.label}
        </button>
        {row.overdue && <span className="overdue-dot" title={tr("Overdue")} />}
      </div>
      <div
        className="pbar-track"
        style={{ ['--bar' as string]: color }}
        onMouseMove={(e) => onTip({ row, x: e.clientX, y: e.clientY })}
        onMouseLeave={() => onTip(null)}
        role="img"
        aria-label={`${row.label}: ${pct(row.progress)} complete`}
      >
        <span className="pbar-fill" style={{ width: `${row.progress * 100}%` }} />
      </div>
      <div className="pbar-value">{pct(row.progress)}</div>
      <div className="pbar-meta">
        {row.kind === 'project' ? `${row.done}/${row.total} tasks` : row.total > 1 ? `${row.done}/${row.total} sub-tasks` : ''} · 🍅 {row.pomodoros.done}/{row.pomodoros.estimated}
      </div>
    </div>
  )
}

function ProgressTable({ groups }: { groups: Groups }) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>{tr("Project / task")}</th>
            <th className="num">{tr("Progress")}</th>
            <th className="num">{tr("Done")}</th>
            <th className="num">{tr("Pomodoros")}</th>
            <th>{tr("Start")}</th>
            <th>{tr("End")}</th>
            <th>{tr("Status")}</th>
          </tr>
        </thead>
        <tbody>
          {groups.flatMap((g) =>
            [g.project, ...g.tasks].map((r) => (
              <tr key={`${r.kind}-${r.id}`} className={r.kind}>
                <td style={{ paddingLeft: r.kind === 'task' ? 28 : 8 }}>{r.label}</td>
                <td className="num">{pct(r.progress)}</td>
                <td className="num">
                  {r.done}/{r.total}
                </td>
                <td className="num">
                  {r.pomodoros.done}/{r.pomodoros.estimated}
                </td>
                <td>{formatDay(r.span.start)}</td>
                <td>{formatDay(r.span.end)}</td>
                <td>{r.progress >= 1 ? tr("Done") : r.overdue ? tr("Overdue") : tr("On track")}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
