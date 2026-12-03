/**
 * Feature: help – floating tips.
 *
 * One listener for the whole app: hovering (or keyboard-focusing, or
 * long-pressing on touch screens) anything with `data-tip`, a `title`, or an
 * icon-only button with an `aria-label` shows a friendly bubble. Native
 * browser tooltips are replaced so they don't double up.
 * Turn off in How-to → "Show tips when I point at something".
 */
import { useEffect, useRef, useState } from 'react'

export const TIPS_PREF = 'ff:pref:help.tips'
export const tipsEnabled = (): boolean => {
  try {
    return localStorage.getItem(TIPS_PREF) !== 'false'
  } catch {
    return true
  }
}

const SELECTOR = '[data-tip], [title], button[aria-label], a[aria-label]'

function tipText(el: HTMLElement): string | null {
  if (el.title) {
    // Keep the text but stop the browser's own (slow, tiny) tooltip.
    el.dataset.tipTitle = el.title
    el.removeAttribute('title')
  }
  const t = el.dataset.tip || el.dataset.tipTitle
  if (t) return t
  const label = el.getAttribute('aria-label')
  // aria-label only for icon-only controls – visible text already explains itself.
  return label && !(el.textContent ?? '').trim() ? label : null
}

interface Bubble {
  text: string
  x: number
  y: number
  above: boolean
}

export function Tips() {
  const [bubble, setBubble] = useState<Bubble | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const current = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const clear = (): void => {
      if (timer.current) clearTimeout(timer.current)
      current.current = null
      setBubble(null)
    }
    const show = (el: HTMLElement, delay: number): void => {
      if (!tipsEnabled() || el === current.current) return
      const text = tipText(el)
      if (!text) return
      if (timer.current) clearTimeout(timer.current)
      current.current = el
      timer.current = setTimeout(() => {
        if (!el.isConnected) return
        const r = el.getBoundingClientRect()
        const above = r.bottom + 90 > window.innerHeight
        setBubble({ text, x: Math.min(Math.max(r.left + r.width / 2, 130), window.innerWidth - 130), y: above ? r.top - 8 : r.bottom + 8, above })
      }, delay)
    }
    const find = (t: EventTarget | null): HTMLElement | null => (t instanceof Element ? (t.closest(SELECTOR) as HTMLElement | null) : null)

    const over = (e: PointerEvent): void => {
      if (e.pointerType === 'touch') return
      const el = find(e.target)
      if (el) show(el, 450)
      else if (current.current) clear()
    }
    const focus = (e: FocusEvent): void => {
      const el = find(e.target)
      if (el && (el as HTMLElement).matches(':focus-visible')) show(el, 200)
    }
    let press: ReturnType<typeof setTimeout> | null = null
    const touchStart = (e: TouchEvent): void => {
      const el = find(e.target)
      if (!el) return
      press = setTimeout(() => show(el, 0), 500)
    }
    const touchEnd = (): void => {
      if (press) clearTimeout(press)
      if (current.current) setTimeout(clear, 1800)
    }

    document.addEventListener('pointerover', over)
    document.addEventListener('focusin', focus)
    document.addEventListener('focusout', clear)
    document.addEventListener('pointerdown', clear)
    document.addEventListener('scroll', clear, true)
    document.addEventListener('touchstart', touchStart, { passive: true })
    document.addEventListener('touchend', touchEnd)
    return () => {
      document.removeEventListener('pointerover', over)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('focusout', clear)
      document.removeEventListener('pointerdown', clear)
      document.removeEventListener('scroll', clear, true)
      document.removeEventListener('touchstart', touchStart)
      document.removeEventListener('touchend', touchEnd)
      clear()
    }
  }, [])

  if (!bubble) return null
  return (
    <div className={`tip-bubble${bubble.above ? ' above' : ''}`} role="tooltip" style={{ left: bubble.x, top: bubble.y }}>
      {bubble.text}
    </div>
  )
}
