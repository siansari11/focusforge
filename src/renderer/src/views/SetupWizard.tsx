/**
 * First-run setup wizard (desktop). Shown automatically until finished or
 * skipped; can be re-run from Settings at any time. Every choice made here is
 * an ordinary setting, so nothing is locked in.
 *
 *   Welcome → Your workday → Google sync (optional) → Chrome (optional) → Done
 */
import { useState } from 'react'
import { buildDemoData } from '@shared/demo'
import { consoleUrls, projectNumberOf } from '@shared/sync/googleSetup'
import { ChromeExtensionSetup, DesktopClientConnect, ExtLink, GoogleSignIn } from '../components/GoogleConnect'
import { Icon } from '../components/Icon'
import { useToday } from '../lib/hooks'
import { navigate } from '../lib/router'
import { dispatch, useApp, useData } from '../state/store'

export const WIZARD_STEPS = ['welcome', 'workday', 'google', 'chrome', 'done'] as const
export type WizardStep = (typeof WIZARD_STEPS)[number]
const LABELS: Record<WizardStep, string> = { welcome: 'Welcome', workday: 'Your workday', google: 'Google sync', chrome: 'Chrome', done: 'Done' }

export function SetupWizard({ initialStep }: { initialStep?: string | null }) {
  const data = useData()
  const cloud = useApp((s) => s.cloud)
  const today = useToday()
  const start = (WIZARD_STEPS as readonly string[]).includes(initialStep ?? '') ? (initialStep as WizardStep) : 'welcome'
  const [step, setStep] = useState<WizardStep>(start)
  const [wantsSync, setWantsSync] = useState<boolean | null>(cloud?.signedIn ? true : null)
  const [sampleData, setSampleData] = useState(false)
  const s = data.settings
  const idx = WIZARD_STEPS.indexOf(step)
  const go = (to: WizardStep): void => setStep(to)
  const next = (): void => setStep(WIZARD_STEPS[Math.min(WIZARD_STEPS.length - 1, idx + 1)])
  const back = (): void => setStep(WIZARD_STEPS[Math.max(0, idx - 1)])

  const finish = (): void => {
    void dispatch({ type: 'settings/update', patch: { setupCompletedAt: new Date().toISOString() } })
    navigate('/list/today')
  }

  const project = cloud?.projectId ?? (cloud?.clientId ? projectNumberOf(cloud.clientId) : null)
  const urls = consoleUrls(project)

  return (
    <div className="wizard-backdrop">
      <div className="wizard" role="dialog" aria-modal="true" aria-label="FocusForge setup">
        <ol className="wizard-progress">
          {WIZARD_STEPS.map((w, i) => (
            <li key={w} className={i < idx ? 'done' : i === idx ? 'current' : ''}>
              <span className="dot">{i < idx ? '✓' : i + 1}</span>
              {LABELS[w]}
            </li>
          ))}
        </ol>

        <div className="wizard-body">
          {step === 'welcome' && (
            <section>
              <div className="wizard-hero">
                <Icon name="tomato" size={44} />
                <h1>Welcome to FocusForge</h1>
                <p>Plan your tasks, focus in Pomodoro intervals, and see every project&apos;s progress side by side.</p>
              </div>
              <p className="hint center">This takes about two minutes. Everything you choose can be changed later in Settings.</p>
            </section>
          )}

          {step === 'workday' && (
            <section>
              <h2>Your workday</h2>
              <p className="hint">Sensible defaults are already filled in – just click Next if they suit you.</p>
              <div className="preset-row" role="group" aria-label="Interval preset">
                {[
                  { label: 'Classic 25 / 5', f: 25, sb: 5, lb: 15 },
                  { label: 'Deep work 50 / 10', f: 50, sb: 10, lb: 30 },
                  { label: 'Short bursts 15 / 3', f: 15, sb: 3, lb: 10 }
                ].map((p) => (
                  <button
                    key={p.label}
                    className={s.focusMinutes === p.f && s.shortBreakMinutes === p.sb ? 'preset on' : 'preset'}
                    onClick={() => void dispatch({ type: 'settings/update', patch: { focusMinutes: p.f, shortBreakMinutes: p.sb, longBreakMinutes: p.lb } })}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <label className="field">
                <span>Daily goal (focus intervals)</span>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={s.dailyGoalPomodoros}
                  onChange={(e) => void dispatch({ type: 'settings/update', patch: { dailyGoalPomodoros: Math.max(1, Math.min(40, Number(e.target.value) || 1)) } })}
                />
              </label>
              <label className="toggle-row">
                <input type="checkbox" checked={s.widget.enabled} onChange={(e) => void dispatch({ type: 'settings/update', patch: { widget: { enabled: e.target.checked } } })} />
                Show the Today widget at the top of my screen
              </label>
              <label className="toggle-row">
                <input type="checkbox" checked={s.launchAtLogin} onChange={(e) => void dispatch({ type: 'settings/update', patch: { launchAtLogin: e.target.checked } })} />
                Start FocusForge when I sign in to Windows
              </label>
              <label className="toggle-row">
                <input type="checkbox" checked={s.notifications} onChange={(e) => void dispatch({ type: 'settings/update', patch: { notifications: e.target.checked } })} />
                Notify me when an interval ends
              </label>
              <div className="field">
                <span>Theme</span>
                <select value={s.theme} onChange={(e) => void dispatch({ type: 'settings/update', patch: { theme: e.target.value as typeof s.theme } })}>
                  <option value="system">Match Windows</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </div>
              {data.tasks.length === 0 && (
                <label className="toggle-row">
                  <input type="checkbox" checked={sampleData} onChange={(e) => setSampleData(e.target.checked)} />
                  Add a few sample projects so I can look around (delete them any time)
                </label>
              )}
            </section>
          )}

          {step === 'google' && (
            <section>
              <h2>Sync with your Google account?</h2>
              <p className="hint">
                Keeps everything in one small private file in your Google account, so you can also use FocusForge in Chrome or on another PC. Syncs every 5 minutes when
                something changed, and whenever you close the app.
              </p>
              <div className="choice-row">
                <button className={wantsSync === true ? 'choice on' : 'choice'} onClick={() => setWantsSync(true)}>
                  <Icon name="sync" size={22} />
                  <b>Yes, sync with Google</b>
                  <span>Use it in Chrome and on other devices</span>
                </button>
                <button className={wantsSync === false ? 'choice on' : 'choice'} onClick={() => setWantsSync(false)}>
                  <Icon name="inbox" size={22} />
                  <b>Not now</b>
                  <span>Keep data on this computer only</span>
                </button>
              </div>

              {wantsSync && (
                <div className="wizard-tasks">
                  <div className="wizard-task">
                    <span className={cloud?.configured ? 'step-num done' : 'step-num'}>{cloud?.configured ? '✓' : 'A'}</span>
                    <div>
                      <b>Connect your Google Cloud &quot;Desktop app&quot; client</b>
                      <DesktopClientConnect />
                    </div>
                  </div>
                  <div className="wizard-task">
                    <span className="step-num">B</span>
                    <div>
                      <b>Allow it in your Google project</b> <span className="hint">(one time – skip if you already did this)</span>
                      <div className="btn-row">
                        <ExtLink href={urls.driveApi}>1 · Enable Google Drive API</ExtLink>
                        <ExtLink href={urls.audience}>2 · Publish app (or add yourself as test user)</ExtLink>
                      </div>
                      <p className="hint">Missed something? The sign-in below tells you exactly what and gives you a one-click fix.</p>
                    </div>
                  </div>
                  <div className="wizard-task">
                    <span className={cloud?.signedIn ? 'step-num done' : 'step-num'}>{cloud?.signedIn ? '✓' : 'C'}</span>
                    <div>
                      <b>Sign in</b>
                      <GoogleSignIn />
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {step === 'chrome' && (
            <section>
              <h2>Use FocusForge in Chrome too?</h2>
              <p className="hint">
                Adds the Today widget to Chrome&apos;s toolbar and opens the full app in a tab, using the same data through your Google account. You can also do this later from
                Settings.
              </p>
              {cloud?.signedIn ? (
                <ChromeExtensionSetup />
              ) : (
                <div className="problem">
                  <strong>Google sync is needed for this</strong>
                  <p>The Chrome extension reads your data from your Google account. Set up sync first, or skip this step.</p>
                  <button className="btn" onClick={() => go('google')}>
                    Back to Google sync
                  </button>
                </div>
              )}
            </section>
          )}

          {step === 'done' && (
            <section>
              <div className="wizard-hero">
                <Icon name="check" size={44} />
                <h1>You&apos;re all set</h1>
              </div>
              <ul className="summary">
                <li>
                  ⏱ Focus {s.focusMinutes} min · break {s.shortBreakMinutes} min · goal {s.dailyGoalPomodoros} intervals/day
                </li>
                <li>{s.widget.enabled ? '🔝 Today widget at the top of your screen – Ctrl+Alt+F shows/hides it' : '🔝 Today widget off (Ctrl+Alt+F turns it on)'}</li>
                <li>{cloud?.signedIn ? `☁ Syncing with ${cloud.email ?? 'your Google account'}` : '💾 Data stays on this computer (turn on sync any time in Settings)'}</li>
                <li>⌨ Ctrl+Alt+P starts/pauses the timer from anywhere</li>
              </ul>
              <p className="hint center">Change any of this later in Settings → or run this wizard again from there.</p>
            </section>
          )}
        </div>

        <footer className="wizard-foot">
          {step === 'welcome' ? (
            <button className="link-btn" onClick={finish}>
              Skip setup
            </button>
          ) : step !== 'done' ? (
            <button className="btn" onClick={back}>
              Back
            </button>
          ) : (
            <span />
          )}
          <div className="wizard-foot-right">
            {(step === 'google' || step === 'chrome') && (
              <button className="link-btn" onClick={() => go('done')}>
                Skip
              </button>
            )}
            {step === 'done' ? (
              <button className="btn primary big" onClick={finish}>
                Start using FocusForge
              </button>
            ) : (
              <button
                className="btn primary big"
                disabled={step === 'google' && wantsSync === null}
                onClick={() => {
                  if (step === 'workday' && sampleData && data.tasks.length === 0) {
                    void dispatch({ type: 'data/replace', data: buildDemoData(today, data.settings) })
                    setSampleData(false)
                  }
                  if (step === 'google' && (!wantsSync || !cloud?.signedIn)) go('done')
                  else next()
                }}
              >
                {step === 'welcome' ? 'Get started' : step === 'google' && wantsSync && !cloud?.signedIn ? 'Finish later' : 'Next'}
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  )
}
