/** Feature: help – types and search for the How-to guides. */
import type { SpotStep } from './Spotlight'
import { de } from './guides.de'
import { en } from './guides.en'

export type CategoryId = 'start' | 'plan' | 'track' | 'focus' | 'look' | 'devices'

export interface Guide {
  id: string
  category: CategoryId
  emoji: string
  title: string
  /** Extra search words (synonyms, other ways of saying it). */
  keywords: string
  /** A short, friendly story: why this helps. */
  story: string[]
  steps: string[]
  example?: string
  showMe?: SpotStep[]
}

export interface GuideSet {
  intro: { title: string; text: string }
  categories: Record<CategoryId, string>
  concepts: Array<{ term: string; emoji: string; text: string }>
  guides: Guide[]
}

export function guideSet(lang: 'en' | 'de'): GuideSet {
  return lang === 'de' ? de : en
}

const norm = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Every word typed must appear somewhere in the guide; title matches rank first. */
export function searchGuides(set: GuideSet, query: string): Guide[] {
  const words = norm(query).split(/\s+/).filter(Boolean)
  if (!words.length) return set.guides
  const scored = set.guides
    .map((g) => {
      const title = norm(g.title)
      const all = norm([g.title, g.keywords, ...g.story, ...g.steps, g.example ?? ''].join(' '))
      if (!words.every((w) => all.includes(w))) return null
      return { g, score: words.filter((w) => title.includes(w)).length * 10 + words.filter((w) => norm(g.keywords).includes(w)).length }
    })
    .filter((x): x is { g: Guide; score: number } => x !== null)
  return scored.sort((a, b) => b.score - a.score).map((x) => x.g)
}
