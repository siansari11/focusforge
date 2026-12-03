/**
 * First start of the web app: a short privacy note and one choice –
 * keep data on this device only, or also sync it with the person's own
 * Google account. Either can be changed later in Settings → Google account sync.
 */
import { useState } from 'react'
import { Icon } from '../components/Icon'
import { dispatch, useApp } from '../state/store'
import { language, tr } from '../features/i18n'

export function WebWelcome() {
  const cloud = useApp((s) => s.cloud)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const finish = (): void => void dispatch({ type: 'settings/update', patch: { setupCompletedAt: new Date().toISOString() } })

  const connect = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      await window.api.cloud.signIn()
      finish()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="wizard-backdrop">
      <div className="wizard" role="dialog" aria-modal="true" aria-label={tr("Welcome to FocusForge")}>
        <div className="wizard-body">
          <section>
            {/* feature: language */}
            <div className="segmented small lang-switch" role="tablist" aria-label="Language / Sprache">
              {(['en', 'de'] as const).map((l) => (
                <button key={l} role="tab" aria-selected={language() === l} className={language() === l ? 'on' : ''} onClick={() => void dispatch({ type: 'settings/update', patch: { language: l } })}>
                  {l === 'en' ? 'English' : 'Deutsch'}
                </button>
              ))}
            </div>
            <div className="wizard-hero">
              <Icon name="tomato" size={44} />
              <h1>{tr("Welcome to FocusForge")}</h1>
              <p>{tr("Plan your tasks, focus in Pomodoro intervals, and see every project's progress side by side.")}</p>
            </div>

            <div className="web-privacy">
              <strong>{tr("Your data is yours.")}</strong>{' '}{tr("FocusForge has no server and no account of its own. Your tasks are saved in this browser and, if you choose, in a hidden FocusForge folder in")}{' '}<em>{tr("your own")}</em>{' '}{tr("Google Drive. Nobody else – including whoever shared this link – can see them.")}
            </div>

            <h2 className="web-choice-title">{tr("Where should your data be kept?")}</h2>
            <div className="web-choices">
              <button className="web-choice" disabled={busy} onClick={finish}>
                <span className="web-choice-icon">💾</span>
                <span>
                  <strong>{tr("Only on this device")}</strong>
                  <small>{tr("Works offline, no sign-in. Use Export / Import in Settings to move data.")}</small>
                </span>
              </button>
              <button className="web-choice" disabled={busy || !cloud?.configured} onClick={() => void connect()}>
                <span className="web-choice-icon">☁</span>
                <span>
                  <strong>{tr("This device + my Google account")}</strong>
                  <small>{tr("Keeps your phone, PC and other browsers in sync. Data is still saved on this device too.")}</small>
                </span>
              </button>
            </div>
            {busy && <p className="muted">{tr("Waiting for Google sign-in…")}</p>}
            {error && (
              <p className="web-error">
                {error}{' '}{tr("You can continue with “Only on this device” and turn on sync later in Settings.")}
              </p>
            )}
            <p className="muted small">{tr("You can switch at any time in Settings → Google account sync.")}</p>
          </section>
        </div>
      </div>
    </div>
  )
}
