/**
 * Feature: Microsoft sync – sign-in for the web app with MSAL (popup + PKCE).
 * Works for personal Microsoft accounts (Outlook, Hotmail, Live) and work or
 * school accounts. Tokens refresh silently from MSAL's cache, so – unlike
 * Google in the browser – sync keeps running without extra clicks.
 *
 * Needs an app registration (type "Single-page application") whose redirect
 * URI is <app URL>/msal-redirect.html. Client id: FOCUSFORGE_MICROSOFT_CLIENT_ID
 * or DEFAULT_MICROSOFT_CLIENT_ID in vite.web.config.ts. See docs/WEB_APP.md.
 */
import type { AccountInfo, PublicClientApplication } from '@azure/msal-browser'
import type { TokenProvider } from '@shared/sync/drive'
import { MICROSOFT_SCOPES } from '@shared/sync/onedrive'
import { isInteractive } from './interaction'

declare const __FF_MICROSOFT_CLIENT_ID__: string
export const MICROSOFT_CLIENT_ID = (typeof __FF_MICROSOFT_CLIENT_ID__ === 'string' ? __FF_MICROSOFT_CLIENT_ID__ : '').trim()
export const microsoftConfigured = /^[0-9a-f-]{36}$/i.test(MICROSOFT_CLIENT_ID)

let appPromise: Promise<PublicClientApplication> | null = null

/** Loaded on demand, so people who never use Microsoft don't download the library. */
function app(): Promise<PublicClientApplication> {
  return (appPromise ??= import('@azure/msal-browser').then(async ({ PublicClientApplication }) => {
    const pca = new PublicClientApplication({
      auth: {
        clientId: MICROSOFT_CLIENT_ID,
        authority: 'https://login.microsoftonline.com/common',
        redirectUri: new URL('msal-redirect.html', location.href).href
      },
      cache: { cacheLocation: 'localStorage' }
    })
    await pca.initialize()
    return pca
  }))
}

function account(pca: PublicClientApplication): AccountInfo | null {
  return pca.getActiveAccount() ?? pca.getAllAccounts()[0] ?? null
}

/** Opens Microsoft's sign-in window. */
export async function microsoftSignIn(): Promise<void> {
  const pca = await app()
  const res = await pca.loginPopup({ scopes: MICROSOFT_SCOPES, prompt: 'select_account' })
  pca.setActiveAccount(res.account)
}

export async function microsoftSignOut(): Promise<void> {
  const pca = await app()
  const acc = account(pca)
  // Forget the account in this browser only (no Microsoft-wide sign-out page).
  if (acc) await pca.clearCache({ account: acc })
}

export const microsoftToken: TokenProvider = async ({ refresh }) => {
  const pca = await app()
  const acc = account(pca)
  if (!acc) throw new Error('Not signed in to Microsoft.')
  try {
    const r = await pca.acquireTokenSilent({ scopes: MICROSOFT_SCOPES, account: acc, forceRefresh: refresh })
    return r.accessToken
  } catch {
    // Consent or session expired – needs a click (e.g. "Sync now"); never open a window on our own.
    if (!isInteractive()) throw new Error('Microsoft sign-in expired – press “Sync now” to continue syncing.')
    const r = await pca.acquireTokenPopup({ scopes: MICROSOFT_SCOPES, account: acc })
    return r.accessToken
  }
}
