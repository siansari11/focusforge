/**
 * Feature: language (English / German).
 *
^ *   tr('Add new task')            → "Neue Aufgabe hinzufügen" in German
^ *   tr('{n} done', { n: 3 })      → placeholders in {braces}
 *
 * The English text itself is the key, so screens stay readable and a missing
 * translation simply shows the English text. German lives in `de.ts`.
 * The app re-mounts when the language changes (see App.tsx), so plain `t()`
 * calls are enough – no hook needed.
 */
import { setDateLocale } from '@shared/dates'
import { helpDe } from '../help/help.de'
import { de } from './de'

export type Language = 'en' | 'de'

const DICTS: Record<Language, Record<string, string>> = { en: {}, de: { ...de, ...helpDe } }
let current: Language = 'en'

export function setLanguage(lang: Language): void {
  current = lang in DICTS ? lang : 'en'
  setDateLocale(current === 'de' ? 'de-DE' : undefined)
  document.documentElement.lang = current
}

export function language(): Language {
  return current
}

export function tr(text: string, vars?: Record<string, string | number>): string {
  let out = DICTS[current][text] ?? text
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v))
  return out
}
