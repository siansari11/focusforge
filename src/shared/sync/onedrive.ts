/**
 * Feature: Microsoft sync – stores the sync file in the user's OneDrive
 * app folder ("Apps/FocusForge"), the Microsoft twin of Google Drive's hidden
 * app-data folder. Same `RemoteStore` contract as `DriveAppDataStore`, so the
 * sync engine works unchanged.
 *
 * Scope needed: Files.ReadWrite.AppFolder (only this one folder) + User.Read (e-mail).
 */
import { SYNC_FILE_NAME, type RemoteFileInfo, type RemoteStore, type TokenProvider } from './drive'

const GRAPH = 'https://graph.microsoft.com/v1.0'
export const MICROSOFT_SCOPES = ['Files.ReadWrite.AppFolder', 'User.Read']

export class OneDriveError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message)
  }
}

interface GraphItem {
  id: string
  eTag?: string
  cTag?: string
  size?: number
  '@microsoft.graph.downloadUrl'?: string
}

export class OneDriveAppFolderStore implements RemoteStore {
  constructor(
    private readonly token: TokenProvider,
    private readonly fileName = SYNC_FILE_NAME,
    private readonly fetchImpl: typeof fetch = (...args) => fetch(...args)
  ) {}

  private path(): string {
    return `${GRAPH}/me/drive/special/approot:/${encodeURIComponent(this.fileName)}`
  }

  async head(): Promise<RemoteFileInfo | null> {
    const res = await this.request(`${this.path()}?select=id,eTag,cTag,size`, {}, false, true)
    if (res.status === 404) return null
    const item = (await res.json()) as GraphItem
    return { id: item.id, version: item.cTag ?? item.eTag ?? '', size: Number(item.size ?? 0) }
  }

  async download(info: RemoteFileInfo): Promise<string> {
    // The pre-signed download URL avoids sending the token to the storage host (CORS-safe).
    const meta = (await (await this.request(`${GRAPH}/me/drive/items/${info.id}?select=id,@microsoft.graph.downloadUrl`)).json()) as GraphItem
    const url = meta['@microsoft.graph.downloadUrl']
    if (!url) throw new OneDriveError('OneDrive: no download link', 500)
    const res = await this.fetchImpl(url)
    if (!res.ok) throw new OneDriveError(`OneDrive download ${res.status}`, res.status)
    return res.text()
  }

  async upload(content: string): Promise<RemoteFileInfo> {
    const res = await this.request(`${this.path()}:/content`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: content })
    const item = (await res.json()) as GraphItem
    return { id: item.id, version: item.cTag ?? item.eTag ?? '', size: Number(item.size ?? content.length) }
  }

  /** fetch with auth; retries once with a fresh token on 401. `allow404` returns 404 instead of throwing. */
  private async request(url: string, init: RequestInit = {}, retried = false, allow404 = false): Promise<Response> {
    const token = await this.token({ refresh: retried })
    const res = await this.fetchImpl(url, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${token}` } })
    if (res.status === 401 && !retried) return this.request(url, init, true, allow404)
    if (res.status === 404 && allow404) return res
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new OneDriveError(`OneDrive ${res.status}: ${text.slice(0, 200)}`, res.status)
    }
    return res
  }
}

/** E-mail / sign-in name of the Microsoft account. */
export async function fetchMicrosoftEmail(token: TokenProvider, fetchImpl: typeof fetch = (...a) => fetch(...a)): Promise<string | null> {
  const res = await fetchImpl(`${GRAPH}/me?$select=mail,userPrincipalName`, { headers: { Authorization: `Bearer ${await token({ refresh: false })}` } })
  if (!res.ok) return null
  const body = (await res.json()) as { mail?: string | null; userPrincipalName?: string }
  return body.mail ?? body.userPrincipalName ?? null
}
