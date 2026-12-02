import { useEffect, useState } from 'react'
import { navigate } from '../lib/router'
import { useApp } from '../state/store'
import { Icon } from './Icon'

export function timeAgo(iso: string | null, now = Date.now()): string {
  if (!iso) return 'never'
  const s = Math.round((now - Date.parse(iso)) / 1000)
  if (s < 45) return 'just now'
  if (s < 90) return '1 min ago'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`
  return new Date(iso).toLocaleDateString()
}

export function timeUntil(iso: string | null, now = Date.now()): string {
  if (!iso) return '—'
  const s = Math.max(0, Math.round((Date.parse(iso) - now) / 1000))
  return s < 60 ? `${s}s` : `${Math.ceil(s / 60)} min`
}

/** Compact "Synced 2 min ago" / "Changes pending" chip in the top bar. */
export function SyncBadge() {
  const cloud = useApp((s) => s.cloud)
  const [, rerender] = useState(0)
  useEffect(() => {
    const id = setInterval(() => rerender((n) => n + 1), 15_000)
    return () => clearInterval(id)
  }, [])
  if (!cloud?.signedIn) return null

  let label: string
  let tone = ''
  if (cloud.syncing) label = 'Syncing…'
  else if (cloud.lastError) {
    label = 'Sync problem'
    tone = ' error'
  } else if (cloud.dirty) {
    label = `Changes pending · next sync in ${timeUntil(cloud.nextSyncAt)}`
    tone = ' pending'
  } else label = `Synced ${timeAgo(cloud.lastSyncAt)}`

  return (
    <button className={`sync-badge${tone}`} onClick={() => navigate('/settings')} title={cloud.lastError ?? `Google account: ${cloud.email ?? 'signed in'}`}>
      <Icon name="sync" size={14} className={cloud.syncing ? 'spin' : undefined} />
      <span>{label}</span>
    </button>
  )
}
