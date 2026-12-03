/**
 * Feature: help – the spotlight used by the guided tour and by "Show me".
 *
 * Dims the screen, highlights one real element (found by its `data-tour`
 * marker) and shows a friendly card next to it with Back / Next buttons.
 * Anyone can start it with `startSpotlight(steps)`.
 */
import { useEffect, useLayoutEffect, useState } from 'react'
import { navigate } from '../../lib/router'
import { tr } from '../i18n'

export interface SpotStep {
  /** `data-tour` value of the element to highlight; none = centred card. */
  target?: string
  /** Page to open first, e.g. '/list/today'. */
  route?: string
  title: string
  text: string
}

const EVENT = 'ff:spotlight'
export function startSpotlight(steps: SpotStep[], onDone?: () => void): void {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { steps, onDone } }))
}

interface Rect {
  top: number
  left: number
  width: number
  height: number
}

export function SpotlightLayer() {
  const [run, setRun] = useState<{ steps: SpotStep[]; onDone?: () => void } | null>(null)
  const [i, setI] = useState(0)
  const [rect, setRect] = useState<Rect | null>(null)

  useEffect(() => {
    const on = (e: Event): void => {
      setRun((e as CustomEvent).detail)
      setI(0)
    }
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])

  const step = run?.steps[i]

  // Open the page, wait for the element, scroll it into view, measure it.
  useLayoutEffect(() => {
    if (!step) return
    setRect(null)
    if (step.route) navigate(step.route)
    if (!step.target) return
    let tries = 0
    let raf = 0
    const find = (): void => {
      const el = document.querySelector(`[data-tour="${step.target}"]`)
      if (el) {
        el.scrollIntoView({ block: 'nearest', inline: 'center' })
        setTimeout(() => {
          const r = el.getBoundingClientRect()
          if (r.width > 0) setRect({ top: r.top, left: r.left, width: r.width, height: r.height })
        }, 120)
      } else if (tries++ < 40) raf = window.setTimeout(find, 50)
    }
    find()
    const onResize = (): void => find()
    window.addEventListener('resize', onResize)
    return () => {
      clearTimeout(raf)
      window.removeEventListener('resize', onResize)
    }
  }, [step])

  useEffect(() => {
    if (!run) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') finish()
      if (e.key === 'ArrowRight') next()
      if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!run || !step) return null
  const last = i === run.steps.length - 1
  function finish(): void {
    run?.onDone?.()
    setRun(null)
  }
  function next(): void {
    if (last) finish()
    else setI(i + 1)
  }

  // Card below the element if there is room, otherwise above; centred when no element.
  const pad = 8
  const cardW = Math.min(360, window.innerWidth - 24)
  let cardStyle: React.CSSProperties = { width: cardW }
  if (rect) {
    const below = rect.top + rect.height + 230 < window.innerHeight
    const left = Math.min(Math.max(rect.left + rect.width / 2 - cardW / 2, 12), window.innerWidth - cardW - 12)
    cardStyle = below ? { ...cardStyle, left, top: rect.top + rect.height + pad + 10 } : { ...cardStyle, left, bottom: window.innerHeight - rect.top + pad + 10 }
  }

  return (
    <div className="spot-layer" role="dialog" aria-modal="true" aria-label={step.title}>
      {rect ? (
        <div className="spot-hole" style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
      ) : (
        <div className="spot-dim" />
      )}
      <div className={`spot-card${rect ? '' : ' centred'}`} style={cardStyle}>
        <div className="spot-count">
          {run.steps.length > 1 && tr('Step {n} of {total}', { n: i + 1, total: run.steps.length })}
        </div>
        <h2>{step.title}</h2>
        <p>{step.text}</p>
        <div className="spot-actions">
          {!last && (
            <button className="link-btn spot-skip" onClick={finish}>
              {tr('Close')}
            </button>
          )}
          {i > 0 && (
            <button className="btn" onClick={() => setI(i - 1)}>
              {tr('Back')}
            </button>
          )}
          <button className="btn primary" autoFocus onClick={next}>
            {last ? tr('Got it') : tr('Next')}
          </button>
        </div>
      </div>
    </div>
  )
}
