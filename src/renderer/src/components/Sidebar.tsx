import { useState } from 'react'
import { contextsInUse, listCounts, type ListKey } from '@shared/selectors'
import { projectProgress } from '@shared/progress'
import { useToday } from '../lib/hooks'
import { seriesColor } from '../lib/palette'
import { listPath, navigate, type Route } from '../lib/router'
import { dispatch, useData } from '../state/store'
import { TopicNav } from '../features/topics/TopicNav'
import { Icon, type IconName } from './Icon'
import { tr } from '../features/i18n'
import { LIST_TIPS } from '../features/help/tips' // feature: help

const SMART_LISTS: Array<{ kind: 'inbox' | 'today' | 'upcoming' | 'all' | 'someday' | 'logbook' | 'waiting' | 'reminders'; label: string; icon: IconName }> = [
  { kind: 'inbox', label: 'Inbox', icon: 'inbox' },
  { kind: 'today', label: 'Today', icon: 'today' },
  { kind: 'upcoming', label: 'Upcoming', icon: 'upcoming' },
  { kind: 'all', label: 'All', icon: 'all' },
  { kind: 'someday', label: 'Someday', icon: 'someday' },
  { kind: 'waiting', label: 'Waiting & blocked', icon: 'hourglass' }, // feature: statuses
  { kind: 'reminders', label: 'Reminders', icon: 'bell' }, // feature: reminders
  { kind: 'logbook', label: 'Logbook', icon: 'logbook' }
]

function sameList(a: ListKey | undefined, b: ListKey): boolean {
  if (!a || a.kind !== b.kind) return false
  return listPath(a) === listPath(b)
}

export function Sidebar({ route }: { route: Route }) {
  const data = useData()
  const today = useToday()
  const counts = listCounts(data, today)
  const current = route.view === 'list' || route.view === 'board' ? route.list : undefined
  const view = route.view === 'board' ? 'board' : 'list'
  const [query, setQuery] = useState(current?.kind === 'search' ? current.query : '')
  const [adding, setAdding] = useState(false)
  const [newProject, setNewProject] = useState('')
  const [showTags, setShowTags] = useState(true)

  const go = (list: ListKey): void => navigate(listPath(list, view))
  const projects = data.projects.filter((p) => !p.archived).sort((a, b) => a.order - b.order)
  const contexts = contextsInUse(data)

  const addProject = async (): Promise<void> => {
    const name = newProject.trim()
    setAdding(false)
    setNewProject('')
    if (!name) return
    const id = await dispatch({ type: 'project/add', project: { name } })
    if (id) go({ kind: 'project', projectId: id })
  }

  return (
    <nav className="sidebar" aria-label={tr("Lists")}>
      <div className="sidebar-brand">
        <Icon name="tomato" size={20} />
        <span>{tr("FocusForge")}</span>
      </div>

      <form
        className="sidebar-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          if (query.trim()) navigate(listPath({ kind: 'search', query: query.trim() }))
        }}
      >
        <Icon name="search" size={16} />
        <input
          value={query}
          placeholder={tr("Search tasks")}
          aria-label={tr("Search tasks")}
          onChange={(e) => {
            setQuery(e.target.value)
            if (e.target.value.trim()) navigate(listPath({ kind: 'search', query: e.target.value.trim() }))
          }}
        />
      </form>

      <ul className="nav-list" data-tour="lists">
        {SMART_LISTS.map((l) => (
          <li key={l.kind}>
            <button className={sameList(current, { kind: l.kind }) ? 'nav-item active' : 'nav-item'} onClick={() => go({ kind: l.kind })} data-tip={LIST_TIPS[l.kind] ? tr(LIST_TIPS[l.kind]) : undefined}>
              <Icon name={l.icon} size={17} />
              <span className="nav-label">{tr(l.label)}</span>
              {counts[l.kind] ? <span className="nav-count">{counts[l.kind]}</span> : null}
            </button>
          </li>
        ))}
      </ul>

      <div className="nav-heading">{tr("Projects")}</div>
      <ul className="nav-list nav-scroll">
        {projects.map((p) => {
          const pct = Math.round(projectProgress(p.id, data.tasks) * 100)
          return (
            <li key={p.id}>
              <button
                className={sameList(current, { kind: 'project', projectId: p.id }) ? 'nav-item active' : 'nav-item'}
                onClick={() => go({ kind: 'project', projectId: p.id })}
                title={`${p.name} — ${pct}% complete`}
              >
                <span className="project-dot" style={{ background: seriesColor(p.colorIndex) }} />
                <span className="nav-label">{p.name}</span>
                <span className="nav-count">{pct}%</span>
              </button>
            </li>
          )
        })}
        {adding ? (
          <li>
            <input
              autoFocus
              className="nav-input"
              placeholder={tr("Project name")}
              value={newProject}
              onChange={(e) => setNewProject(e.target.value)}
              onBlur={addProject}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void addProject()
                if (e.key === 'Escape') setAdding(false)
              }}
            />
          </li>
        ) : null}
      </ul>

      {/* feature: topics */}
      <TopicNav current={current} />

      {(data.tags.length > 0 || contexts.length > 0) && (
        <>
          <button className="nav-heading nav-heading-btn" onClick={() => setShowTags(!showTags)} aria-expanded={showTags}>
            <Icon name={showTags ? 'chevronDown' : 'chevronRight'} size={14} />{' '}{tr("Tags & contexts")}
          </button>
          {showTags && (
            <ul className="nav-list chips">
              {data.tags.map((t) => (
                <li key={t.id}>
                  <button
                    className={sameList(current, { kind: 'tag', tagId: t.id }) ? 'chip active' : 'chip'}
                    onClick={() => go({ kind: 'tag', tagId: t.id })}
                  >
                    <span className="project-dot" style={{ background: seriesColor(t.colorIndex) }} />#{t.name}
                  </button>
                </li>
              ))}
              {contexts.map((c) => (
                <li key={c}>
                  <button
                    className={sameList(current, { kind: 'context', context: c }) ? 'chip active' : 'chip'}
                    onClick={() => go({ kind: 'context', context: c })}
                  >
                    {c}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <div className="sidebar-footer">
        <button className="nav-item" onClick={() => setAdding(true)}>
          <Icon name="plus" size={17} />
          <span className="nav-label">{tr("Add project")}</span>
        </button>
        {window.api.host === 'desktop' && (
          <button className="icon-btn" title={tr("Show / hide the Today widget (Ctrl+Alt+F)")} onClick={() => window.api.toggleWidget()}>
            <Icon name="widget" />
          </button>
        )}
      </div>
    </nav>
  )
}
