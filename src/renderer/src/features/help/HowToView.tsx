/**
 * Feature: help – the "How to" tab (#/help).
 * Search for what you want to do, read a short friendly story with steps and
 * an example, then press "Show me" to be pointed at the right place.
 */
import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { language, tr } from '../i18n'
import { useLocalPref } from '../board/prefs'
import { guideSet, searchGuides, type CategoryId, type Guide } from './guides'
import { startSpotlight } from './Spotlight'
import { tipsEnabled } from './Tips'
import { startTour } from './tour'

export function HowToView() {
  const set = guideSet(language())
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<CategoryId | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [tips, setTips] = useLocalPref<boolean>('help.tips', tipsEnabled())

  const found = searchGuides(set, query).filter((g) => !category || g.category === category)
  const searching = query.trim().length > 0 || category !== null

  return (
    <div className="report-view howto-view">
      <div className="report-scroll">
        <header className="howto-hero">
          <h1>{set.intro.title}</h1>
          <p>{set.intro.text}</p>
          <label className="howto-search">
            <Icon name="search" size={20} />
            <input
              autoFocus
              value={query}
              placeholder={tr('For example: remind me, waiting, today, timer…')}
              aria-label={tr('Search the help')}
              onChange={(e) => {
                setQuery(e.target.value)
                setOpen(null)
              }}
            />
            {query && (
              <button className="icon-btn" aria-label={tr('Clear search')} onClick={() => setQuery('')}>
                <Icon name="close" size={16} />
              </button>
            )}
          </label>
          <div className="chip-row howto-cats" role="group" aria-label={tr('Topics')}>
            {(Object.keys(set.categories) as CategoryId[]).map((c) => (
              <button key={c} className={`chip-btn${category === c ? ' on' : ''}`} aria-pressed={category === c} onClick={() => setCategory(category === c ? null : c)}>
                {set.categories[c]}
              </button>
            ))}
          </div>
          <div className="howto-actions">
            <button className="btn primary" onClick={startTour}>
              <Icon name="play" size={14} /> {tr('Take the guided tour')}
            </button>
            <label className="inline-check">
              <input
                type="checkbox"
                checked={tips}
                onChange={(e) => {
                  setTips(e.target.checked)
                }}
              />
              {tr('Show tips when I point at something')}
            </label>
          </div>
        </header>

        {searching ? (
          <section>
            <h2 className="howto-h2">{found.length ? tr('Here is what I found') : tr('Hmm, nothing matched')}</h2>
            {found.length === 0 && <p className="hint">{tr('Try a simpler word, like “task”, “date” or “remind”. Or take the guided tour.')}</p>}
            <div className="guide-list">
              {found.map((g) => (
                <GuideCard key={g.id} guide={g} open={open === g.id} onToggle={() => setOpen(open === g.id ? null : g.id)} />
              ))}
            </div>
          </section>
        ) : (
          <>
            {(Object.keys(set.categories) as CategoryId[]).map((c) => (
              <section key={c}>
                <h2 className="howto-h2">{set.categories[c]}</h2>
                <div className="guide-list">
                  {set.guides
                    .filter((g) => g.category === c)
                    .map((g) => (
                      <GuideCard key={g.id} guide={g} open={open === g.id} onToggle={() => setOpen(open === g.id ? null : g.id)} />
                    ))}
                </div>
              </section>
            ))}
            <section>
              <h2 className="howto-h2">{tr('What is what?')}</h2>
              <div className="concept-grid">
                {set.concepts.map((c) => (
                  <div key={c.term} className="concept">
                    <span className="concept-emoji" aria-hidden>
                      {c.emoji}
                    </span>
                    <div>
                      <strong>{c.term}</strong>
                      <p>{c.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  )
}

function GuideCard({ guide, open, onToggle }: { guide: Guide; open: boolean; onToggle: () => void }) {
  return (
    <article className={`guide${open ? ' open' : ''}`}>
      <button className="guide-head" aria-expanded={open} onClick={onToggle}>
        <span className="guide-emoji" aria-hidden>
          {guide.emoji}
        </span>
        <span className="guide-title">{guide.title}</span>
        <Icon name={open ? 'chevronDown' : 'chevronRight'} size={18} />
      </button>
      {open && (
        <div className="guide-body">
          {guide.story.map((p) => (
            <p key={p} className="guide-story">
              {p}
            </p>
          ))}
          <h3>{tr('How to do it')}</h3>
          <ol className="guide-steps">
            {guide.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          {guide.example && (
            <div className="guide-example">
              <strong>{tr('For example')}</strong>
              <p>{guide.example}</p>
            </div>
          )}
          {guide.showMe && (
            <button className="btn primary" onClick={() => startSpotlight(guide.showMe ?? [])}>
              👉 {tr('Show me')}
            </button>
          )}
        </div>
      )}
    </article>
  )
}
