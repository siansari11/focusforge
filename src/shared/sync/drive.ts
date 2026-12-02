/**
 * Minimal Google Drive v3 client for ONE small file in the hidden
 * `appDataFolder` of the signed-in Google account.
 *
 * - `appDataFolder` is private to this app's Google Cloud project: it doesn't
 *   show up in the user's Drive, and other apps can't read it.
 * - Scope needed: https://www.googleapis.com/auth/drive.appdata
 *
 * Uses only `fetch`, so it runs unchanged in Electron's main process and in a
 * Chrome extension service worker.
 */

export const SYNC_FILE_NAME = 'focusforge-data.json'
export const GOOGLE_SCOPES = ['https://www.googleapis.com/auth/drive.appdata', 'openid', 'email']

/** Returns an OAuth access token. `refresh: true` = the last one was rejected. */
export type TokenProvider = (opts: { refresh: boolean }) => Promise<string>

export interface RemoteFileInfo {
  id: string
  /** Drive increments this on every change – used to skip needless downloads. */
  version: string
  size: number
}

/** What the sync engine needs from any cloud backend (Drive, a test fake …). */
export interface RemoteStore {
  head(): Promise<RemoteFileInfo | null>
  download(info: RemoteFileInfo): Promise<string>
  upload(content: string, existing: RemoteFileInfo | null): Promise<RemoteFileInfo>
}

export class DriveError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message)
  }
}

const API = 'https://www.googleapis.com/drive/v3'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3'

export class DriveAppDataStore implements RemoteStore {
  constructor(
    private readonly token: TokenProvider,
    private readonly fileName = SYNC_FILE_NAME,
    private readonly fetchImpl: typeof fetch = (...args) => fetch(...args)
  ) {}

  async head(): Promise<RemoteFileInfo | null> {
    const q = encodeURIComponent(`name = '${this.fileName}' and trashed = false`)
    const res = await this.request(`${API}/files?spaces=appDataFolder&q=${q}&fields=files(id,version,size,modifiedTime)&orderBy=modifiedTime desc&pageSize=10`)
    const body = (await res.json()) as { files?: Array<{ id: string; version: string; size?: string }> }
    const file = body.files?.[0]
    return file ? { id: file.id, version: String(file.version), size: Number(file.size ?? 0) } : null
  }

  async download(info: RemoteFileInfo): Promise<string> {
    const res = await this.request(`${API}/files/${info.id}?alt=media`)
    return res.text()
  }

  async upload(content: string, existing: RemoteFileInfo | null): Promise<RemoteFileInfo> {
    let res: Response
    if (existing) {
      res = await this.request(`${UPLOAD}/files/${existing.id}?uploadType=media&fields=id,version,size`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: content
      })
    } else {
      const boundary = `ff-${Math.random().toString(36).slice(2)}`
      const metadata = JSON.stringify({ name: this.fileName, parents: ['appDataFolder'], mimeType: 'application/json' })
      const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${content}\r\n--${boundary}--`
      res = await this.request(`${UPLOAD}/files?uploadType=multipart&fields=id,version,size`, {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body
      })
    }
    const file = (await res.json()) as { id: string; version: string; size?: string }
    return { id: file.id, version: String(file.version), size: Number(file.size ?? content.length) }
  }

  /** fetch with auth; retries once with a fresh token on 401. */
  private async request(url: string, init: RequestInit = {}, retried = false): Promise<Response> {
    const token = await this.token({ refresh: retried })
    const res = await this.fetchImpl(url, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${token}` } })
    if (res.status === 401 && !retried) return this.request(url, init, true)
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new DriveError(`Google Drive ${res.status}: ${text.slice(0, 200)}`, res.status)
    }
    return res
  }
}

/** E-mail address of the signed-in account (needs the `email` scope). */
export async function fetchGoogleEmail(token: TokenProvider, fetchImpl: typeof fetch = (...a) => fetch(...a)): Promise<string | null> {
  const res = await fetchImpl('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${await token({ refresh: false })}` } })
  if (!res.ok) return null
  const body = (await res.json()) as { email?: string }
  return body.email ?? null
}
