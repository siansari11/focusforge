/**
 * Feature: collapsible board – which cards, columns and lanes are folded.
 * Remembered per device (localStorage). One shared store, so every card,
 * column header and toolbar button sees the same state instantly.
 */
import { useSyncExternalStore } from 'react'

/** cards/cols/lanes: folded. open: cards showing their full text instead of the fixed-size preview. */
export type CollapseKind = 'cards' | 'cols' | 'lanes' | 'open'

const key = (k: CollapseKind): string => `ff:pref:collapse.${k}`
const sets: Record<CollapseKind, Set<string>> = { cards: read('cards'), cols: read('cols'), lanes: read('lanes'), open: read('open') }
const listeners = new Set<() => void>()
let version = 0

function read(k: CollapseKind): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(key(k)) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

function changed(k: CollapseKind): void {
  try {
    localStorage.setItem(key(k), JSON.stringify([...sets[k]]))
  } catch {
    /* private mode – keep in memory */
  }
  version++
  listeners.forEach((l) => l())
}

export function toggleCollapsed(k: CollapseKind, id: string): void {
  if (!sets[k].delete(id)) sets[k].add(id)
  changed(k)
}

export function collapseAll(k: CollapseKind, ids: string[]): void {
  ids.forEach((id) => sets[k].add(id))
  changed(k)
}

export function expandEverything(): void {
  for (const k of Object.keys(sets) as CollapseKind[]) {
    sets[k].clear()
    changed(k)
  }
}

/** Re-renders the caller whenever anything is folded or unfolded. */
export function useCollapsed(): (k: CollapseKind, id: string) => boolean {
  useSyncExternalStore(
    (cb) => (listeners.add(cb), () => void listeners.delete(cb)),
    () => version
  )
  return (k, id) => sets[k].has(id)
}
