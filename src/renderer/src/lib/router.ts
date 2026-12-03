/**
 * Minimal hash router – no dependency needed for a desktop app.
 *
 * Routes:
 *   /list/<list>[/<arg>]   task list (inbox|today|upcoming|all|someday|logbook|project|tag|context|search)
 *   /board/<list>[/<arg>]  Kanban board of the same scope
 *   /timer /progress /report /sounds /achievements /settings /summary /topics
 *   /setup[/<step>]        first-run setup wizard (desktop)
 */
import { useSyncExternalStore } from 'react'
import type { ListKey } from '@shared/selectors'

export type PageView = 'timer' | 'progress' | 'report' | 'sounds' | 'achievements' | 'settings' | 'summary' | 'topics' | 'help'
export type Route = { view: 'list' | 'board'; list: ListKey } | { view: PageView } | { view: 'setup'; step: string | null }

const DEFAULT = '/list/today'
const PAGES: PageView[] = ['timer', 'progress', 'report', 'sounds', 'achievements', 'settings', 'summary', 'topics', 'help']
const SIMPLE_LISTS = ['inbox', 'today', 'upcoming', 'all', 'someday', 'logbook', 'reminders', 'waiting'] as const

export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '') || DEFAULT
  const [, view, kind, ...rest] = path.split('/')
  const arg = decodeURIComponent(rest.join('/'))
  if (view === 'list' || view === 'board') {
    let list: ListKey
    if (kind === 'project') list = { kind: 'project', projectId: arg }
    else if (kind === 'tag') list = { kind: 'tag', tagId: arg }
    else if (kind === 'context') list = { kind: 'context', context: arg }
    else if (kind === 'search') list = { kind: 'search', query: arg }
    else if (kind === 'topic') list = { kind: 'topic', topicId: arg }
    else if ((SIMPLE_LISTS as readonly string[]).includes(kind)) list = { kind: kind as (typeof SIMPLE_LISTS)[number] }
    else list = { kind: 'today' }
    return { view, list }
  }
  if ((PAGES as string[]).includes(view)) return { view: view as PageView }
  if (view === 'setup') return { view: 'setup', step: kind || null }
  return parseRoute(`#${DEFAULT}`)
}

export function listPath(list: ListKey, view: 'list' | 'board' = 'list'): string {
  const base = `/${view}/${list.kind}`
  switch (list.kind) {
    case 'project':
      return `${base}/${list.projectId}`
    case 'tag':
      return `${base}/${list.tagId}`
    case 'context':
      return `${base}/${encodeURIComponent(list.context)}`
    case 'search':
      return `${base}/${encodeURIComponent(list.query)}`
    case 'topic':
      return `${base}/${list.topicId}`
    default:
      return base
  }
}

export function navigate(path: string): void {
  const target = path.startsWith('#') ? path : `#${path}`
  if (location.hash !== target) location.hash = target
}

const subscribe = (cb: () => void): (() => void) => {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash)
  return parseRoute(hash)
}
