/** Per-device view preferences (not synced), stored in localStorage. */
import { useState } from 'react'

export function useLocalPref<T>(key: string, fallback: T): [T, (v: T) => void] {
  const storageKey = `ff:pref:${key}`
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      return raw === null ? fallback : (JSON.parse(raw) as T)
    } catch {
      return fallback
    }
  })
  const set = (v: T): void => {
    setValue(v)
    try {
      localStorage.setItem(storageKey, JSON.stringify(v))
    } catch {
      /* private mode – keep in memory */
    }
  }
  return [value, set]
}
