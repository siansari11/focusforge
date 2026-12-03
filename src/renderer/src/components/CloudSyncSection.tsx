import { useState } from 'react'
import { projectNumberOf } from '@shared/sync/googleSetup'
import { navigate } from '../lib/router'
import { useApp } from '../state/store'
import { ChromeExtensionSetup, DesktopClientConnect, GoogleSignIn, Problem } from './GoogleConnect'
import { Icon } from './Icon'
import { timeAgo, timeUntil } from './SyncBadge'

const formatBytes = (n: number | null): string => (n === null ? '—' : n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`)

/**
 * Settings → Google account sync. Every part of the connection can be
 * changed here at any time: the Google client, the signed-in account, and
 * (desktop) the Chrome extension.
 */
export function CloudSyncSection() {
  const cloud = useApp((s) => s.cloud)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!cloud) return null
  const desktop = window.api.host === 'desktop'
  const project = cloud.projectId ?? (cloud.clientId ? projectNumberOf(cloud.clientId) : null)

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

  return (
    <>
      <section className="settings-section" aria-labelledby="cloud-sync-h">
        <div className="section-head">
          <h2 id="cloud-sync-h">Google account sync</h2>
          {desktop && (
            <button className="btn small" onClick={() => navigate('/setup/google')}>
              Open setup wizard
            </button>
          )}
        </div>
        <p className="hint">
          Keeps every task, project, timeline and session in one small file in your Google account (a hidden FocusForge folder in Google Drive that only this app can
          see). Changes upload in the next 5-minute window – only when something changed – and when you close the app or sign out.
        </p>
        {window.api.host === 'web' && (
          <p className="hint">
            <strong>Data is kept:</strong> {cloud?.signedIn ? '💾 on this device + ☁ in your Google account' : '💾 only on this device'}. FocusForge has no server;
            nobody else – including whoever shared this link – can see your data.
          </p>
        )}

        {desktop ? (
          <>
            <div className="settings-sub">Google client</div>
            <DesktopClientConnect compact />
            {cloud.configured && (
              <>
                <div className="settings-sub">Account</div>
                <GoogleSignIn />
              </>
            )}
          </>
        ) : (
          !cloud.signedIn &&
          (cloud.configured ? (
            <button className="btn primary" disabled={busy} onClick={() => run(() => window.api.cloud.signIn())}>
              <Icon name="sync" size={14} /> {busy ? 'Waiting for Google…' : 'Sign in with Google'}
            </button>
          ) : (
            <p className="hint">
              <strong>Not connected yet.</strong>{' '}
              {cloud.setupHint ?? 'Open the FocusForge desktop app → Settings → Chrome extension, then click ↻ on this extension in chrome://extensions.'}
            </p>
          ))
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

        {!desktop && <Problem message={error ?? cloud.lastError} project={project} />}
        {desktop && error && <Problem message={error} project={project} />}
      </section>

      {desktop && (
        <section className="settings-section" aria-labelledby="chrome-ext-h">
          <h2 id="chrome-ext-h">Chrome extension</h2>
          <p className="hint">Use FocusForge in Chrome: Today widget in the toolbar, full app in a tab, same data through your Google account.</p>
          <ChromeExtensionSetup />
        </section>
      )}
    </>
  )
}
