/**
 * Feature: topics – side panel section. Collapsible (click the heading) and
 * scrollable when there are many topics; remembered per device.
 */
import { tasksInTopic, topics } from '@shared/features/topics'
import type { ListKey } from '@shared/selectors'
import { Icon } from '../../components/Icon'
import { listPath, navigate } from '../../lib/router'
import { seriesColor } from '../../lib/palette'
import { useData } from '../../state/store'
import { useLocalPref } from '../board/prefs'
import { tr } from '../i18n'

export function TopicNav({ current }: { current: ListKey | undefined }) {
  const data = useData()
  const [open, setOpen] = useLocalPref<boolean>('sidebar.topicsOpen', true)
  const list = topics(data)
  if (list.length === 0) return null
  return (
    <div className={`topic-nav-wrap${open ? '' : ' closed'}`}>
      <div className="nav-heading topic-nav-head">
        <button className="link-btn topic-nav-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name={open ? 'chevronDown' : 'chevronRight'} size={12} /> {tr('Topics')} <span className="nav-count">{list.length}</span>
        </button>
        <button className="link-btn" onClick={() => navigate('/topics')} data-tip={tr('Open the Topics page')}>
          {tr('All')}
        </button>
      </div>
      {open && (
        <ul className="nav-list topic-nav">
          {list.map((t) => {
            const items = tasksInTopic(data, t.id).filter((x) => x.status !== 'cancelled')
            const done = items.filter((x) => x.status === 'done').length
            const active = current?.kind === 'topic' && current.topicId === t.id
            return (
              <li key={t.id}>
                <button
                  className={active ? 'nav-item active' : 'nav-item'}
                  onClick={() => navigate(listPath({ kind: 'topic', topicId: t.id }, 'board'))}
                  title={`${t.name} — ${done}/${items.length} ${tr('done')}`}
                >
                  <span className="project-dot" style={{ background: seriesColor(t.colorIndex) }} />
                  <span className="nav-label">{t.name}</span>
                  <span className="nav-count">
                    {done}/{items.length}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
