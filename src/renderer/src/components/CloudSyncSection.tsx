import { useState } from 'react'
import { useApp } from '../state/store'
import { Icon } from './Icon'
import { timeAgo, timeUntil } from './SyncBadge'

const formatBytes = (n: number | null): string => (n === null ? '—' : n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`)

/**
 * Settings → Google account sync. Sign in once on each device (desktop app
 * and Chrome extension) and they share one small file in your Google Drive's
 * hidden app-data folder.
 */
export function CloudSyncSection() {
  const cloud = useApp((s) => s.cloud)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [clientId, setClientId] = useState('')
  const [clientSecret, setClientSecret] = useState('')
  if (!cloud) return null

  const run = async (fn: () => Promise<unknown>): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }
  const configure = window.api.cloud.configure

  return (
    <section className="settings-section" aria-labelledby="cloud-sync-h">
      <h2 id="cloud-sync-h">Google account sync</h2>
      <p className="hint">
        Keeps every task, project, timeline and session in one small file in your Google account (a hidden FocusForge folder in Google Drive that only this app can
        see). Sign in with the same Google account in the desktop app and the Chrome extension to use your data in both. Changes are uploaded in the next 5-minute
        sync window, only when something changed, and again when you close the app or sign out.
      </p>

      {!cloud.configured && (
        <div className="cloud-setup">
          <p className="hint">
            <strong>One-time setup:</strong> {cloud.setupHint}
          </p>
          {configure && (
            <>
              <label className="field">
                <span>OAuth client ID</span>
                <input value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="1234-abc.apps.googleusercontent.com" />
              </label>
              <label className="field">
                <span>OAuth client secret</span>
                <input type="password" value={clientSecret} onChange={(e) => setClientSecret(e.target.value)} placeholder="GOCSPX-…" />
              </label>
              <button className="btn" disabled={busy || !clientId.trim() || !clientSecret.trim()} onClick={() => run(() => configure({ clientId, clientSecret }))}>
                Save
              </button>
            </>
          )}
        </div>
      )}

      {cloud.configured && !cloud.signedIn && (
        <button className="btn primary" disabled={busy} onClick={() => run(() => window.api.cloud.signIn())}>
          <Icon name="sync" size={14} /> {busy ? 'Waiting for Google…' : 'Sign in with Google'}
        </button>
      )}

      {cloud.signedIn && (
        <>
          <dl className="cloud-facts">
            <dt>Account</dt>
            <dd>{cloud.email ?? 'Signed in'}</dd>
            <dt>Last synced</dt>
            <dd>{cloud.syncing ? 'Syncing now…' : timeAgo(cloud.lastSyncAt)}</dd>
            <dt>Unsynced changes</dt>
            <dd>{cloud.dirty ? `Yes – next sync window in ${timeUntil(cloud.nextSyncAt)}` : 'None'}</dd>
            <dt>Cloud file size</dt>
            <dd>{formatBytes(cloud.remoteBytes)}</dd>
          </dl>
          <div className="btn-row">
            <button className="btn" disabled={busy || cloud.syncing} onClick={() => run(() => window.api.cloud.syncNow())}>
              <Icon name="sync" size={14} /> Sync now
            </button>
            <button className="btn" disabled={busy} onClick={() => run(() => window.api.cloud.signOut())}>
              Sign out
            </button>
          </div>
        </>
      )}

      {(error ?? cloud.lastError) && <p className="cloud-error">⚠ {error ?? cloud.lastError}</p>}
    </section>
  )
}
