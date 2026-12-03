/** Feature: topics – sidebar section listing open topics with their progress. */
import { descendantsOf, topics } from '@shared/features/topics'
import type { ListKey } from '@shared/selectors'
import { Icon } from '../../components/Icon'
import { listPath, navigate } from '../../lib/router'
import { useData } from '../../state/store'
import { tr } from '../i18n'

export function TopicNav({ current }: { current: ListKey | undefined }) {
  const data = useData()
  const list = topics(data)
  if (list.length === 0) return null
  return (
    <>
      <button className="nav-heading nav-heading-btn" onClick={() => navigate('/topics')}>
        {tr("Topics")}
      </button>
      <ul className="nav-list topic-nav">
        {list.map((t) => {
          const items = descendantsOf(data, t.id).filter((x) => x.status !== 'cancelled')
          const done = items.filter((x) => x.status === 'done').length
          const active = current?.kind === 'topic' && current.topicId === t.id
          return (
            <li key={t.id}>
              <button className={active ? 'nav-item active' : 'nav-item'} onClick={() => navigate(listPath({ kind: 'topic', topicId: t.id }, 'board'))} title={`${t.title} — ${done}/${items.length} ${tr('done')}`}>
                <Icon name="layers" size={16} />
                <span className="nav-label">{t.title}</span>
                <span className="nav-count">
                  {done}/{items.length}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
