import { useEffect, useState } from 'react'
import type { DeepPartial } from '@shared/actions'
import { buildDemoData } from '@shared/demo'
import { emptyData } from '@shared/defaults'
import type { SyncProviderInfo } from '@shared/ipc'
import type { Settings, WidgetAnchor } from '@shared/types'
import { playChime } from '../audio/chime'
import { CloudSyncSection } from '../components/CloudSyncSection'
import { navigate } from '../lib/router'
import { Icon } from '../components/Icon'
import { useToday } from '../lib/hooks'
import { seriesColor } from '../lib/palette'
import { dispatch, useData } from '../state/store'

export function SettingsView() {
  const data = useData()
  const today = useToday()
  const s = data.settings
  const set = (patch: DeepPartial<Settings>): void => void dispatch({ type: 'settings/update', patch })
  const [status, setStatus] = useState('')
  const [providers, setProviders] = useState<SyncProviderInfo[]>([])

  useEffect(() => {
    void window.api.listSyncProviders().then(setProviders)
  }, [])

  const archived = data.projects.filter((p) => p.archived)
  // The floating widget window, tray and global shortcuts only exist on desktop;
  // in Chrome the widget is the toolbar popup.
  const desktop = window.api.host === 'desktop'

  return (
    <div className="settings-view">
      <header className="view-head">
        <div className="view-title">
          <h1>Settings</h1>
        </div>
        {window.api.host === 'desktop' && (
          <button className="btn" onClick={() => navigate('/setup/welcome')}>
            Run setup wizard again
          </button>
        )}
        {status && <span className="status-msg">{status}</span>}
      </header>

      <div className="settings-scroll">
        <CloudSyncSection />

        <Section title="Pomodoro timer">
          <NumberField label="Focus (minutes)" value={s.focusMinutes} min={1} max={180} onChange={(v) => set({ focusMinutes: v })} />
          <NumberField label="Short break (minutes)" value={s.shortBreakMinutes} min={1} max={60} onChange={(v) => set({ shortBreakMinutes: v })} />
          <NumberField label="Long break (minutes)" value={s.longBreakMinutes} min={1} max={120} onChange={(v) => set({ longBreakMinutes: v })} />
          <NumberField label="Long break after every … intervals" value={s.longBreakEvery} min={1} max={12} onChange={(v) => set({ longBreakEvery: v })} />
          <NumberField label="Daily goal (intervals)" value={s.dailyGoalPomodoros} min={1} max={40} onChange={(v) => set({ dailyGoalPomodoros: v })} />
          <Toggle label="Start breaks automatically" checked={s.autoStartBreaks} onChange={(v) => set({ autoStartBreaks: v })} />
          <Toggle label="Start the next focus interval automatically" checked={s.autoStartFocus} onChange={(v) => set({ autoStartFocus: v })} />
        </Section>

        <Section title="Alerts">
          <Toggle label="Desktop notification when an interval ends" checked={s.notifications} onChange={(v) => set({ notifications: v })} />
          <Toggle label="Play a chime when an interval ends" checked={s.chimeEnabled} onChange={(v) => set({ chimeEnabled: v })} />
          <div className="field">
            <span>Chime volume</span>
            <input type="range" min={0} max={1} step={0.05} value={s.chimeVolume} onChange={(e) => set({ chimeVolume: Number(e.target.value) })} />
            <button className="btn small" onClick={() => playChime('toBreak', s.chimeVolume)}>
              Test
            </button>
          </div>
        </Section>

        {desktop && (
        <Section title="Today widget">
          <p className="hint">
            A slim bar pinned to the top of your screen with today&apos;s tasks and a Pomodoro button next to each — no need to open the full app. Drag it anywhere by its left
            edge. Shortcut: <kbd>{s.shortcuts.toggleWidget}</kbd>
          </p>
          <Toggle label="Show the widget" checked={s.widget.enabled} onChange={(v) => set({ widget: { enabled: v } })} />
          <Toggle label="Keep it above other windows" checked={s.widget.alwaysOnTop} onChange={(v) => set({ widget: { alwaysOnTop: v } })} />
          <div className="field">
            <span>Position</span>
            <select value={s.widget.anchor} onChange={(e) => set({ widget: { anchor: e.target.value as WidgetAnchor } })}>
              <option value="top-center">Top centre</option>
              <option value="top-left">Top left</option>
              <option value="top-right">Top right</option>
              <option value="custom" disabled={s.widget.x === null}>
                Where I dragged it
              </option>
            </select>
          </div>
          <div className="field">
            <span>Opacity</span>
            <input type="range" min={0.5} max={1} step={0.01} value={s.widget.opacity} onChange={(e) => set({ widget: { opacity: Number(e.target.value) } })} />
          </div>
        </Section>
        )}

        <Section title="Appearance & system">
          <div className="field">
            <span>Theme</span>
            <select value={s.theme} onChange={(e) => set({ theme: e.target.value as Settings['theme'] })}>
              <option value="system">Match system</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </div>
          <div className="field">
            <span>Week starts on</span>
            <select value={s.weekStartsOn} onChange={(e) => set({ weekStartsOn: Number(e.target.value) as 0 | 1 })}>
              <option value={1}>Monday</option>
              <option value={0}>Sunday</option>
            </select>
          </div>
          {desktop && (
            <>
              <Toggle label="Keep running in the tray when the window is closed" checked={s.closeToTray} onChange={(v) => set({ closeToTray: v })} />
              <Toggle label="Launch at login (installed app only)" checked={s.launchAtLogin} onChange={(v) => set({ launchAtLogin: v })} />
              <TextField label="Shortcut: show/hide widget" value={s.shortcuts.toggleWidget} onChange={(v) => set({ shortcuts: { toggleWidget: v } })} />
              <TextField label="Shortcut: start/pause timer" value={s.shortcuts.toggleTimer} onChange={(v) => set({ shortcuts: { toggleTimer: v } })} />
            </>
          )}
        </Section>

        <Section title="Tags">
          {data.tags.length === 0 && <p className="hint">Add tags from a task&apos;s detail panel or with #tag when typing a task.</p>}
          <ul className="tag-admin">
            {data.tags.map((t) => (
              <li key={t.id}>
                <button className="project-dot btn-dot" style={{ background: seriesColor(t.colorIndex) }} title="Change colour" onClick={() => void dispatch({ type: 'tag/update', id: t.id, patch: { colorIndex: (t.colorIndex + 1) % 8 } })} />
                <input defaultValue={t.name} onBlur={(e) => e.target.value.trim() && e.target.value !== t.name && void dispatch({ type: 'tag/update', id: t.id, patch: { name: e.target.value.trim() } })} />
                <button className="icon-btn tiny" aria-label={`Delete tag ${t.name}`} onClick={() => void dispatch({ type: 'tag/delete', id: t.id })}>
                  <Icon name="trash" size={14} />
                </button>
              </li>
            ))}
          </ul>
        </Section>

        {archived.length > 0 && (
          <Section title="Archived projects">
            <ul className="tag-admin">
              {archived.map((p) => (
                <li key={p.id}>
                  <span className="project-dot" style={{ background: seriesColor(p.colorIndex) }} />
                  <span>{p.name}</span>
                  <button className="btn small" onClick={() => void dispatch({ type: 'project/update', id: p.id, patch: { archived: false } })}>
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section title="Sync & integrations">
          <ul className="provider-list">
            {providers.map((p) => (
              <li key={p.id}>
                <div>
                  <strong>{p.name}</strong>
                  <span className="hint">{p.description}</span>
                </div>
                <button
                  className="btn small"
                  disabled={!p.ready}
                  onClick={async () => {
                    setStatus('Syncing…')
                    setStatus(await window.api.runSync(p.id))
                  }}
                >
                  <Icon name="sync" size={14} /> {p.ready ? (p.direction === 'export' ? 'Export' : 'Sync now') : 'Not configured'}
                </button>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Your data">
          <p className="hint">Everything is stored locally on this computer. Back it up or move it with an export.</p>
          <div className="btn-row">
            <button className="btn" onClick={async () => setStatus((await window.api.exportData('json')) ? 'Backup saved.' : '')}>
              <Icon name="download" size={14} /> Backup (JSON)
            </button>
            <button className="btn" onClick={async () => setStatus((await window.api.exportData('csv')) ? 'CSV saved.' : '')}>
              <Icon name="download" size={14} /> Tasks (CSV)
            </button>
            <button className="btn" onClick={async () => setStatus((await window.api.exportData('ics')) ? 'Calendar saved.' : '')}>
              <Icon name="calendar" size={14} /> Calendar (.ics)
            </button>
            <button
              className="btn"
              onClick={async () => {
                if (!confirm('Importing replaces all current data with the backup. Continue?')) return
                setStatus((await window.api.importData()) ? 'Backup restored.' : '')
              }}
            >
              <Icon name="upload" size={14} /> Restore backup
            </button>
          </div>
          <div className="btn-row">
            <button
              className="btn"
              onClick={() => {
                if (confirm('Replace your current data with the sample workspace? Export a backup first if you want to keep it.')) {
                  void dispatch({ type: 'data/replace', data: buildDemoData(today, s) })
                  setStatus('Sample data loaded.')
                }
              }}
            >
              Load sample data
            </button>
            <button
              className="btn danger"
              onClick={() => {
                if (confirm('Delete ALL tasks, projects and history? Settings are kept. This cannot be undone.')) {
                  void dispatch({ type: 'data/replace', data: { ...emptyData(), settings: s } })
                  setStatus('All data cleared.')
                }
              }}
            >
              Clear all data
            </button>
          </div>
        </Section>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="settings-section">
      <h2>{title}</h2>
      {children}
    </section>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle-row">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

function NumberField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const [text, setText] = useState(String(value))
  useEffect(() => setText(String(value)), [value])
  const commit = (): void => {
    const n = Math.round(Number(text))
    if (Number.isFinite(n)) onChange(Math.max(min, Math.min(max, n)))
    else setText(String(value))
  }
  return (
    <label className="field">
      <span>{label}</span>
      <input type="number" min={min} max={max} value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} />
    </label>
  )
}

function TextField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input defaultValue={value} onBlur={(e) => e.target.value !== value && onChange(e.target.value.trim())} />
    </label>
  )
}
