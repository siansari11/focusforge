import { useState } from 'react'
import { projectNumberOf } from '@shared/sync/googleSetup'
import { navigate } from '../lib/router'
import { useApp } from '../state/store'
import { ChromeExtensionSetup, DesktopClientConnect, GoogleSignIn, Problem } from './GoogleConnect'
import { Icon } from './Icon'
import { timeAgo, timeUntil } from './SyncBadge'
import { tr } from '../features/i18n'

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

  // feature: Microsoft sync
  const available = cloud?.providers?.filter((p) => p.configured) ?? [{ id: 'google' as const, name: 'Google', configured: true }]
  const multi = available.length > 1
  const providerName = cloud?.provider === 'microsoft' ? 'Microsoft' : 'Google'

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
          <h2 id="cloud-sync-h">{multi ? tr("Online account sync") : tr("Google account sync")}</h2>
          {desktop && (
            <button className="btn small" onClick={() => navigate('/setup/google')}>
              {tr("Open setup wizard")}
            </button>
          )}
        </div>
        <p className="hint">
          {tr("Keeps every task, project, timeline and session in one small file in your Google account (a hidden FocusForge folder in Google Drive that only this app can see). Changes upload in the next 5-minute window – only when something changed – and when you close the app or sign out.")}
        </p>
        {window.api.host === 'web' && (
          <p className="hint">
            <strong>{tr("Data is kept:")}</strong> {cloud?.signedIn ? tr('💾 on this device + ☁ in your {name} account', { name: providerName }) : tr("💾 only on this device")}{tr(". FocusForge has no server; nobody else – including whoever shared this link – can see your data.")}
          </p>
        )}

        {desktop ? (
          <>
            <div className="settings-sub">{tr("Google client")}</div>
            <DesktopClientConnect compact />
            {cloud.configured && (
              <>
                <div className="settings-sub">{tr("Account")}</div>
                <GoogleSignIn />
              </>
            )}
          </>
        ) : (
          !cloud.signedIn &&
          (cloud.configured ? (
            // feature: Microsoft sync – one button per sign-in option this host offers
            <div className="btn-row signin-row">
              {available.map((p) => (
                <button key={p.id} className={`btn primary signin-${p.id}`} disabled={busy} onClick={() => run(() => window.api.cloud.signIn(p.id))}>
                  <Icon name="sync" size={14} /> {busy ? tr('Waiting for {name}…', { name: p.name }) : tr('Sign in with {name}', { name: p.name })}
                </button>
              ))}
              {multi && <p className="hint signin-note">{tr('Google: data in your Google Drive. Microsoft (Outlook, Hotmail, work or school): data in your OneDrive. Use the same one on every device.')}</p>}
            </div>
          ) : (
            <p className="hint">
              <strong>{tr("Not connected yet.")}</strong>{' '}
              {cloud.setupHint ?? tr("Open the FocusForge desktop app → Settings → Chrome extension, then click ↻ on this extension in chrome://extensions.")}
            </p>
          ))
        )}

        {cloud.signedIn && (
          <>
            <dl className="cloud-facts">
              <dt>{tr("Account")}</dt>
              <dd>
                {cloud.email ?? tr("Signed in")}
                {multi && ` (${cloud.provider === 'microsoft' ? 'Microsoft OneDrive' : 'Google Drive'})`}
              </dd>
              <dt>{tr("Last synced")}</dt>
              <dd>{cloud.syncing ? tr("Syncing now…") : timeAgo(cloud.lastSyncAt)}</dd>
              <dt>{tr("Unsynced changes")}</dt>
              <dd>{cloud.dirty ? tr('Yes – next sync window in {t}', { t: timeUntil(cloud.nextSyncAt) }) : tr("None")}</dd>
              <dt>{tr("Cloud file size")}</dt>
              <dd>{formatBytes(cloud.remoteBytes)}</dd>
            </dl>
            <div className="btn-row">
              <button className="btn" disabled={busy || cloud.syncing} onClick={() => run(() => window.api.cloud.syncNow())}>
                <Icon name="sync" size={14} />{' '}{tr("Sync now")}
              </button>
              <button className="btn" disabled={busy} onClick={() => run(() => window.api.cloud.signOut())}>
                {tr("Sign out")}
              </button>
            </div>
          </>
        )}

        {!desktop && <Problem message={(error ?? cloud.lastError) ? tr(error ?? cloud.lastError ?? '') : null} project={project} />}
        {desktop && error && <Problem message={error} project={project} />}
      </section>

      {desktop && (
        <section className="settings-section" aria-labelledby="chrome-ext-h">
          <h2 id="chrome-ext-h">{tr("Chrome extension")}</h2>
          <p className="hint">{tr("Use FocusForge in Chrome: Today widget in the toolbar, full app in a tab, same data through your Google account.")}</p>
          <ChromeExtensionSetup />
        </section>
      )}
    </>
  )
}
