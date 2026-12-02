/**
 * Google sign-in for the desktop app (OAuth 2.0 "installed app" flow).
 *
 *  1. Start a one-shot HTTP listener on 127.0.0.1:<random port>.
 *  2. Open Google's consent page in the user's browser (PKCE + state).
 *  3. Google redirects back to the listener with a code → exchange for tokens.
 *  4. Keep only the refresh token, encrypted with the OS keychain
 *     (Electron safeStorage → DPAPI on Windows). Access tokens live in memory.
 *
 * Needs an OAuth client of type **Desktop app** from Google Cloud Console –
 * see docs/GOOGLE_SYNC_SETUP.md. Client id/secret come from the environment
 * (FOCUSFORGE_GOOGLE_CLIENT_ID / _SECRET) or Settings → Google account sync.
 */
import { safeStorage, shell } from 'electron'
import { createHash, randomBytes } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { GOOGLE_SCOPES } from '@shared/sync/drive'
import { writeFileAtomic } from '../store'

export interface GoogleClientConfig {
  clientId: string
  clientSecret: string
  projectId?: string | null
}

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke'
const SIGN_IN_TIMEOUT_MS = 5 * 60_000

const b64url = (buf: Buffer): string => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export class GoogleAuth {
  private readonly configFile: string
  private readonly tokenFile: string
  private access: { token: string; expiresAt: number } | null = null

  constructor(dir: string) {
    this.configFile = path.join(dir, 'google-client.json')
    this.tokenFile = path.join(dir, 'google-token.bin')
  }

  config(): GoogleClientConfig | null {
    const envId = process.env.FOCUSFORGE_GOOGLE_CLIENT_ID
    const envSecret = process.env.FOCUSFORGE_GOOGLE_CLIENT_SECRET
    if (envId && envSecret) return { clientId: envId, clientSecret: envSecret }
    try {
      const cfg = JSON.parse(fs.readFileSync(this.configFile, 'utf8')) as GoogleClientConfig
      return cfg.clientId && cfg.clientSecret ? cfg : null
    } catch {
      return null
    }
  }

  setConfig(cfg: GoogleClientConfig): void {
    writeFileAtomic(this.configFile, JSON.stringify({ clientId: cfg.clientId.trim(), clientSecret: cfg.clientSecret.trim(), projectId: cfg.projectId ?? null }))
    this.access = null
  }

  isSignedIn(): boolean {
    return fs.existsSync(this.tokenFile)
  }

  async signIn(): Promise<void> {
    const cfg = this.config()
    if (!cfg) throw new Error('Add your Google OAuth client id and secret first.')
    const verifier = b64url(randomBytes(32))
    const challenge = b64url(createHash('sha256').update(verifier).digest())
    const state = b64url(randomBytes(16))

    const server = http.createServer()
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const port = (server.address() as { port: number }).port
    const redirectUri = `http://127.0.0.1:${port}`

    try {
      const code = new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Sign-in timed out.')), SIGN_IN_TIMEOUT_MS)
        server.on('request', (req, res) => {
          const url = new URL(req.url ?? '/', redirectUri)
          const got = url.searchParams.get('code')
          const error = url.searchParams.get('error')
          if (!got && !error) {
            res.writeHead(404).end()
            return
          }
          const ok = !!got && url.searchParams.get('state') === state
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
          res.end(
            `<!doctype html><meta charset="utf-8"><title>FocusForge</title><body style="font:16px system-ui;padding:48px;text-align:center">` +
              (ok ? '<h2>✅ Signed in to FocusForge</h2><p>You can close this tab and return to the app.</p>' : `<h2>Sign-in failed</h2><p>${error ?? 'state mismatch'}</p>`) +
              '</body>'
          )
          clearTimeout(timer)
          if (ok) resolve(got!)
          else reject(new Error(`Google sign-in failed: ${error ?? 'state mismatch'}`))
        })
      })

      const params = new URLSearchParams({
        client_id: cfg.clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: GOOGLE_SCOPES.join(' '),
        code_challenge: challenge,
        code_challenge_method: 'S256',
        state,
        access_type: 'offline',
        prompt: 'consent'
      })
      await shell.openExternal(`${AUTH_URL}?${params}`)

      const tokens = await this.tokenRequest({
        grant_type: 'authorization_code',
        code: await code,
        redirect_uri: redirectUri,
        code_verifier: verifier,
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret
      })
      if (!tokens.refresh_token) throw new Error('Google did not return a refresh token. Remove FocusForge at myaccount.google.com/permissions and try again.')
      this.saveRefreshToken(tokens.refresh_token)
      this.access = { token: tokens.access_token, expiresAt: Date.now() + tokens.expires_in * 1000 }
    } finally {
      server.close()
    }
  }

  /** A valid access token, refreshing it when needed. */
  async accessToken(opts: { refresh: boolean } = { refresh: false }): Promise<string> {
    if (!opts.refresh && this.access && this.access.expiresAt - 60_000 > Date.now()) return this.access.token
    const cfg = this.config()
    const refreshToken = this.loadRefreshToken()
    if (!cfg || !refreshToken) throw new Error('Not signed in to Google.')
    try {
      const tokens = await this.tokenRequest({ grant_type: 'refresh_token', refresh_token: refreshToken, client_id: cfg.clientId, client_secret: cfg.clientSecret })
      this.access = { token: tokens.access_token, expiresAt: Date.now() + tokens.expires_in * 1000 }
      return this.access.token
    } catch (err) {
      // Revoked or expired consent → treat as signed out.
      if (err instanceof Error && /invalid_grant/.test(err.message)) this.forget()
      throw err
    }
  }

  async signOut(): Promise<void> {
    const refreshToken = this.loadRefreshToken()
    this.forget()
    if (refreshToken) {
      await fetch(`${REVOKE_URL}?token=${encodeURIComponent(refreshToken)}`, { method: 'POST' }).catch(() => undefined)
    }
  }

  /* ------------------------------------------------------------------- */

  private forget(): void {
    this.access = null
    fs.rmSync(this.tokenFile, { force: true })
  }

  private saveRefreshToken(token: string): void {
    const data = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(token) : Buffer.from(`plain:${token}`)
    writeFileAtomic(this.tokenFile, data)
  }

  private loadRefreshToken(): string | null {
    try {
      const buf = fs.readFileSync(this.tokenFile)
      const text = buf.toString('utf8')
      return text.startsWith('plain:') ? text.slice(6) : safeStorage.decryptString(buf)
    } catch {
      return null
    }
  }

  private async tokenRequest(body: Record<string, string>): Promise<{ access_token: string; expires_in: number; refresh_token?: string }> {
    const res = await fetch(TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body) })
    const json = (await res.json()) as Record<string, unknown>
    if (!res.ok) throw new Error(`Google token error: ${String(json.error ?? res.status)} ${String(json.error_description ?? '')}`.trim())
    return json as { access_token: string; expires_in: number; refresh_token?: string }
  }
}
