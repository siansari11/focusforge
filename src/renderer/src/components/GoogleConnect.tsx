/**
 * Reusable "connect Google" building blocks shared by the setup wizard and
 * Settings: client import (file / clipboard / manual), sign-in with friendly
 * error diagnosis, and the Chrome-extension preparation flow.
 */
import { useEffect, useState } from 'react'
import type { ExtensionSetupStatus } from '@shared/ipc'
import { consoleUrls, diagnoseGoogleError, extractGoogleCredentials, projectNumberOf } from '@shared/sync/googleSetup'
import { useApp } from '../state/store'
import { Icon } from './Icon'

/** "123456789012-abc…" – enough to recognise a client id without the noise. */
export const shortId = (id: string | null | undefined): string => {
  const core = (id ?? '').replace('.apps.googleusercontent.com', '')
  return core.length > 20 ? `${core.slice(0, 20)}…` : core
}

/** External link that opens in the user's browser. */
export function ExtLink({ href, children, primary }: { href: string; children: React.ReactNode; primary?: boolean }) {
  return (
    <a className={primary ? 'btn primary' : 'btn'} href={href} target="_blank" rel="noreferrer">
      {children} <Icon name="external" size={13} />
    </a>
  )
}

export function Problem({ message, project, onRetry }: { message: string | null | undefined; project: string | null; onRetry?: () => void }) {
  const p = diagnoseGoogleError(message, project)
  if (!p) return null
  return (
    <div className="problem" role="alert">
      <strong>⚠ {p.title}</strong>
      <p>{p.help}</p>
      <div className="btn-row">
        {p.fix && <ExtLink href={p.fix.url}>{p.fix.label}</ExtLink>}
        {onRetry && (
          <button className="btn" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------------- */

/** Step: connect the "Desktop app" OAuth client. */
export function DesktopClientConnect({ compact = false }: { compact?: boolean }) {
  const cloud = useApp((s) => s.cloud)
  const [error, setError] = useState<string | null>(null)
  const [manual, setManual] = useState(false)
  const [clientId, setClientId] = useState('')
  const [clientSecret, setClientSecret] = useState('')
  const setup = window.api.setup
  if (!cloud || !setup) return null
  const urls = consoleUrls(cloud.projectId ?? (cloud.clientId ? projectNumberOf(cloud.clientId) : null))

  const pickFile = async (): Promise<void> => {
    setError(null)
    const r = await setup.importGoogleClientFile()
    if (r.error) setError(r.error)
  }
  const paste = async (): Promise<void> => {
    setError(null)
    const found = extractGoogleCredentials(await setup.readClipboardText())
    if (!found.clientId && !found.clientSecret) {
      setError('Nothing useful on the clipboard. Copy the Client ID or Client secret from Google Cloud and click Paste again.')
      return
    }
    setManual(true)
    if (found.clientId) setClientId(found.clientId)
    if (found.clientSecret) setClientSecret(found.clientSecret)
  }
  const saveManual = async (): Promise<void> => {
    setError(null)
    try {
      await window.api.cloud.configure?.({ clientId, clientSecret })
      setManual(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  if (cloud.configured && !manual) {
    return (
      <div className="connect-done">
        <Icon name="check" size={16} /> Google client connected <code>{shortId(cloud.clientId)}</code>
        {cloud.projectId && <span className="hint"> · project {cloud.projectId}</span>}
        <button className="link-btn small-link" onClick={() => setManual(true)}>
          Change
        </button>
      </div>
    )
  }

  return (
    <div className="connect-block">
      {!compact && (
        <ol className="steps">
          <li>
            Open your project&apos;s <b>Clients</b> page and click your <b>Desktop app</b> client (or <b>+ Create client → Desktop app</b>).
          </li>
          <li>
            Click <b>Download JSON</b> (or <b>Add secret</b> if no download is offered), then come back here.
          </li>
        </ol>
      )}
      <div className="btn-row">
        <ExtLink href={urls.clients}>Open Google Cloud clients</ExtLink>
        <button className="btn primary" onClick={pickFile}>
          <Icon name="upload" size={14} /> Choose downloaded file…
        </button>
        <button className="btn" onClick={paste} title="Reads a copied Client ID / secret from the clipboard">
          Paste from clipboard
        </button>
        <button className="link-btn small-link" onClick={() => setManual(!manual)}>
          {manual ? 'Hide manual entry' : 'Type it in instead'}
        </button>
      </div>
      {manual && (
        <div className="manual-fields">
          <label className="field">
            <span>Client ID</span>
            <input value={clientId} onChange={(e) => setClientId(e.target.value.trim())} placeholder="1234-abc.apps.googleusercontent.com" />
          </label>
          <label className="field">
            <span>Client secret</span>
            <input type="password" value={clientSecret} onChange={(e) => setClientSecret(e.target.value.trim())} placeholder="GOCSPX-…" />
          </label>
          <button className="btn primary" disabled={!clientId || !clientSecret} onClick={saveManual}>
            Save
          </button>
        </div>
      )}
      {error && <p className="cloud-error">⚠ {error}</p>}
    </div>
  )
}

/** Step: sign in, with diagnosis of whatever goes wrong. */
export function GoogleSignIn() {
  const cloud = useApp((s) => s.cloud)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!cloud) return null
  const project = cloud.projectId ?? (cloud.clientId ? projectNumberOf(cloud.clientId) : null)

  const signIn = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      await window.api.cloud.signIn()
    } catch (err) {
      setError(err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(err))
    } finally {
      setBusy(false)
    }
  }

  if (cloud.signedIn) {
    return (
      <div className="connect-done">
        <Icon name="check" size={16} /> Signed in as <b>{cloud.email ?? 'your Google account'}</b>
        {cloud.lastSyncAt && <span className="hint"> · first sync done</span>}
        {cloud.lastError && <Problem message={cloud.lastError} project={project} onRetry={() => void window.api.cloud.syncNow()} />}
      </div>
    )
  }
  return (
    <div className="connect-block">
      <button className="btn primary big" disabled={busy || !cloud.configured} onClick={signIn}>
        <Icon name="sync" size={15} className={busy ? 'spin' : undefined} /> {busy ? 'Waiting for you in the browser…' : 'Sign in with Google'}
      </button>
      {busy && <p className="hint">Your browser opened Google&apos;s sign-in. If it says &quot;Google hasn&apos;t verified this app&quot;, click Continue – it&apos;s your own app.</p>}
      <Problem message={error} project={project} onRetry={signIn} />
    </div>
  )
}

/* ------------------------------------------------------------------------- */

/** Chrome extension: client id → prepared folder → load unpacked. */
export function ChromeExtensionSetup() {
  const cloud = useApp((s) => s.cloud)
  const setup = window.api.setup
  const [status, setStatus] = useState<ExtensionSetupStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [manualId, setManualId] = useState('')

  useEffect(() => {
    void setup?.extensionStatus().then(setStatus)
  }, [setup])
  if (!setup || !status) return null
  if (!status.available) return <p className="hint">This installation doesn&apos;t include the Chrome extension.</p>
  const urls = consoleUrls(cloud?.projectId ?? (cloud?.clientId ? projectNumberOf(cloud.clientId) : null))

  const copy = (text: string, what: string): void => {
    void navigator.clipboard.writeText(text)
    setCopied(what)
    setTimeout(() => setCopied(null), 1500)
  }
  const run = async (fn: () => Promise<ExtensionSetupStatus | { ok: boolean; result?: ExtensionSetupStatus; error?: string }>): Promise<void> => {
    setError(null)
    try {
      const r = await fn()
      if ('extensionId' in r) setStatus(r)
      else if (r.error) setError(r.error)
      else if (r.result) setStatus(r.result)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }
  const pasteId = async (): Promise<void> => {
    const { clientId } = extractGoogleCredentials(await setup.readClipboardText())
    if (clientId) await run(() => setup.setExtensionClientId(clientId))
    else setError('No client ID on the clipboard. Copy the Chrome extension client ID and click Paste again.')
  }
  const ready = async (): Promise<void> => {
    await run(() => setup.prepareExtension())
    await setup.openChromeExtensions()
  }

  return (
    <div className="ext-setup">
      <div className="ext-step">
        <span className={status.clientId ? 'step-num done' : 'step-num'}>{status.clientId ? '✓' : '1'}</span>
        <div>
          <b>Create a &quot;Chrome extension&quot; client</b> in the same Google project, with this Item ID:
          <div className="copy-row">
            <code>{status.extensionId}</code>
            <button className="btn small" onClick={() => copy(status.extensionId, 'id')}>
              {copied === 'id' ? 'Copied ✓' : 'Copy'}
            </button>
            <ExtLink href={urls.createClient}>Create client</ExtLink>
          </div>
          {status.clientId ? (
            <div className="connect-done">
              <Icon name="check" size={15} /> Extension client <code>{shortId(status.clientId)}</code>
              <button className="link-btn small-link" onClick={() => void run(() => setup.setExtensionClientId(null))}>
                Change
              </button>
            </div>
          ) : (
            <div className="btn-row">
              <button className="btn primary" onClick={() => void run(() => setup.importExtensionClientFile())}>
                <Icon name="upload" size={14} /> Choose downloaded file…
              </button>
              <button className="btn" onClick={pasteId}>
                Paste client ID
              </button>
              <input className="inline-input" placeholder="…or type the client ID" value={manualId} onChange={(e) => setManualId(e.target.value.trim())} />
              <button className="btn" disabled={!manualId} onClick={() => void run(() => setup.setExtensionClientId(manualId))}>
                Save
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="ext-step">
        <span className={status.prepared ? 'step-num done' : 'step-num'}>{status.prepared ? '✓' : '2'}</span>
        <div>
          <b>Add it to Chrome</b> (one time):
          <div className="btn-row">
            <button className="btn primary" onClick={ready}>
              <Icon name="external" size={14} /> {status.prepared ? 'Open Chrome extensions' : 'Prepare & open Chrome extensions'}
            </button>
            {status.prepared && (
              <button className="btn" onClick={() => copy(status.folder, 'folder')}>
                {copied === 'folder' ? 'Folder path copied ✓' : 'Copy folder path'}
              </button>
            )}
            {status.prepared && (
              <button className="btn" onClick={() => void setup.showExtensionFolder()}>
                Show folder
              </button>
            )}
          </div>
          {!status.chromeFound && <p className="hint">Google Chrome wasn&apos;t found – the Chrome download page opens instead.</p>}
          <ol className="steps">
            <li>
              In Chrome, switch on <b>Developer mode</b> (top-right).
            </li>
            <li>
              Click <b>Load unpacked</b>, paste the folder path (<kbd>Ctrl</kbd>+<kbd>V</kbd>) into the address bar of the dialog and click <b>Select Folder</b>.
            </li>
            <li>
              Pin 🍅 FocusForge (puzzle icon), open it, then <b>Settings → Sign in with Google</b>.
            </li>
          </ol>
          {status.prepared && (
            <p className="hint">
              Folder: <code>{status.folder}</code>. After changing the client later, click ↻ on the FocusForge card in chrome://extensions.
            </p>
          )}
        </div>
      </div>
      {error && <p className="cloud-error">⚠ {error}</p>}
    </div>
  )
}
