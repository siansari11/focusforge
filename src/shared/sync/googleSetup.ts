/**
 * Helpers that make Google setup "click, don't type":
 *  - read the client JSON file Google Cloud Console lets you download,
 *  - pick a client id / secret out of whatever is on the clipboard,
 *  - turn cryptic Google errors into a plain explanation + the exact console
 *    page that fixes it.
 */

export const EXTENSION_ID = 'cjbnmdmlinkeggopcacbpjmmplbcgmfc'

export interface ParsedGoogleClient {
  clientId: string
  clientSecret: string | null
  projectId: string | null
}

const CLIENT_ID_RE = /\b\d{6,}-[a-z0-9]+\.apps\.googleusercontent\.com\b/
const CLIENT_SECRET_RE = /\bGOCSPX-[A-Za-z0-9_-]{10,}\b/

/**
 * Parse a downloaded `client_secret_*.json` (Desktop app) or the JSON of a
 * Chrome-extension client. Throws a friendly error for anything else.
 */
export function parseGoogleClientJson(text: string): ParsedGoogleClient {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('That file is not a Google client file (it is not JSON).')
  }
  const root = raw as Record<string, Record<string, unknown> | undefined>
  const body = root.installed ?? root.web ?? (raw as Record<string, unknown>)
  const clientId = typeof body?.client_id === 'string' ? body.client_id : null
  if (!clientId || !CLIENT_ID_RE.test(clientId)) throw new Error('No OAuth client id found in that file. Download the JSON from Google Cloud Console → Clients.')
  return {
    clientId,
    clientSecret: typeof body?.client_secret === 'string' && body.client_secret ? body.client_secret : null,
    projectId: typeof body?.project_id === 'string' ? body.project_id : null
  }
}

/** Find a client id and/or secret anywhere in pasted text. */
export function extractGoogleCredentials(text: string): { clientId?: string; clientSecret?: string } {
  const id = text.match(CLIENT_ID_RE)?.[0]
  const secret = text.match(CLIENT_SECRET_RE)?.[0]
  return { ...(id ? { clientId: id } : {}), ...(secret ? { clientSecret: secret } : {}) }
}

/** Project number is the numeric prefix of every client id. */
export function projectNumberOf(clientId: string): string | null {
  return clientId.match(/^(\d+)-/)?.[1] ?? null
}

/** Deep links into Google Cloud Console (project id or number both work). */
export function consoleUrls(project: string | null) {
  const q = project ? `?project=${encodeURIComponent(project)}` : ''
  return {
    newProject: 'https://console.cloud.google.com/projectcreate',
    driveApi: `https://console.cloud.google.com/apis/library/drive.googleapis.com${q}`,
    branding: `https://console.cloud.google.com/auth/branding${q}`,
    audience: `https://console.cloud.google.com/auth/audience${q}`,
    clients: `https://console.cloud.google.com/auth/clients${q}`,
    createClient: `https://console.cloud.google.com/auth/clients/create${q}`,
    permissions: 'https://myaccount.google.com/connections'
  }
}

export interface GoogleProblem {
  title: string
  help: string
  fix?: { label: string; url: string }
}

/** Explain a sign-in / Drive error and point at the console page that fixes it. */
export function diagnoseGoogleError(message: string | null | undefined, project: string | null): GoogleProblem | null {
  if (!message) return null
  const m = message.toLowerCase()
  const urls = consoleUrls(project)
  if (/accessnotconfigured|service_disabled|has not been used in project|drive api.*disabled|it is disabled/.test(m)) {
    return {
      title: 'Google Drive API is switched off for your project',
      help: 'Open the page below, click Enable, wait a few seconds, then try again.',
      fix: { label: 'Enable Google Drive API', url: urls.driveApi }
    }
  }
  if (/access_denied|not completed the google verification|test user|org_internal|403/.test(m) && !/insufficient/.test(m)) {
    return {
      title: 'Google blocked the sign-in for this account',
      help: 'Your app is in "Testing". On the Audience page either click "Publish app" (recommended – no review needed for FocusForge) or add your Gmail address as a test user, then try again.',
      fix: { label: 'Open Audience settings', url: urls.audience }
    }
  }
  if (/invalid_client|unauthorized_client|deleted_client|invalid client/.test(m)) {
    return {
      title: 'Google does not recognise this client id / secret',
      help: 'Make sure you used a client of type "Desktop app" and copied the full id and secret – or download the client JSON again.',
      fix: { label: 'Open OAuth clients', url: urls.clients }
    }
  }
  if (/invalid_grant/.test(m)) {
    return {
      title: 'Your Google sign-in expired',
      help: 'This happens every 7 days while the app is in "Testing". Sign in again – and click "Publish app" on the Audience page so it stops happening.',
      fix: { label: 'Open Audience settings', url: urls.audience }
    }
  }
  if (/redirect_uri_mismatch/.test(m)) {
    return {
      title: 'Wrong client type',
      help: 'The client must be of type "Desktop app" (not "Web application").',
      fix: { label: 'Create a Desktop app client', url: urls.createClient }
    }
  }
  if (/timed out|cancel/.test(m)) {
    return { title: 'Sign-in did not finish', help: 'The browser window was closed or took too long. Click "Sign in with Google" again.' }
  }
  if (/fetch failed|network|enotfound|econnrefused|offline/.test(m)) {
    return { title: 'No connection to Google', help: 'Check your internet connection. Your edits are safe and will sync automatically later.' }
  }
  return { title: 'Google sync problem', help: message }
}
