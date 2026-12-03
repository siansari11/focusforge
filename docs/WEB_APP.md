# Web app (any browser, phone or PC)

FocusForge also runs as an installable web app (PWA). It is the same React app as the desktop app and the Chrome extension. A small host layer in `src/web/webApi.ts` runs the store, the timer and the sync engine inside the page and saves to the browser's local storage.

- **Open it:** `https://<your-github-user>.github.io/focusforge/`
- **Install it:**
  - Android (Chrome): ⋮ → *Add to Home screen* / *Install app*
  - iPhone (Safari): Share → *Add to Home Screen*
  - PC (Chrome or Edge): the install icon in the address bar
- **Offline:** the app opens without a connection. Edits sync once you're back online.
- **Sync:** uses the same Google Drive file as the desktop app and the extension (see below).

## Publishing (one-time, then automatic)

`.github/workflows/pages.yml` builds and publishes the app on every push to `main`.

1. GitHub → repo **Settings → Pages → Source: GitHub Actions**.
   GitHub Pages on a free account needs a **public** repository. The repository holds no secrets: OAuth *client ids* are not secret, and `extension-key.json` is a public key.
2. Push to `main`, or run the workflow by hand under **Actions → Web app (GitHub Pages) → Run workflow**.

Local commands: `npm run dev:web` (dev server), `npm run build:web` (writes `dist-web/`), `npm run preview:web`.

## Turning on Google sync for the web app

Use the **same Google Cloud project** as your desktop and extension clients. Drive's hidden app-data folder is shared per project, so all three see the same file.

1. Google Cloud Console → *APIs & Services → Credentials → Create credentials → OAuth client ID*.
2. Application type: **Web application**.
3. **Authorized JavaScript origins:** `https://<your-github-user>.github.io` (add `http://localhost:5173` too if you want sync in `npm run dev:web`).
4. Copy the client id (`…apps.googleusercontent.com`).
5. Put the client id in `DEFAULT_WEB_CLIENT_ID` in `vite.web.config.ts` (already done for this repo), or set the Actions variable `FOCUSFORGE_GOOGLE_WEB_CLIENT_ID`.
6. Push, or re-run the Pages workflow. Then open the app → **Settings → Google account sync → Sign in with Google**.

If your OAuth consent screen is in *Testing* mode, your Google account must be listed as a test user, which it already is if desktop sync works.

## Differences from the desktop app

| | Web app |
|---|---|
| Today widget | No floating widget. On phones, add the installed app to your home screen. The *Today* and *Timer* shortcuts are available on a long-press of the icon. |
| Timer | Keeps exact time (it stores the end time, not a countdown). Browsers pause background tabs, so a notification may arrive a little late. When you return, the timer is correct. |
| Google sign-in | Browser tokens last about one hour. If sync shows *"needs a click"*, press **Sync now** once. |
| Data | Kept per browser. Sign in to Google sync to share it between devices, or use Export / Import JSON. |

## Turning on Microsoft sign-in (Outlook, Hotmail, work or school accounts)

Data goes to the folder `Apps/FocusForge` in the person's own OneDrive. The button appears once a client id is set.

1. Sign in at <https://entra.microsoft.com> with **your personal Microsoft account**, not an employer or school account. A personal account may first need a free Azure sign-up to register apps.
2. *App registrations → New registration*
   - Name: `FocusForge`
   - Supported account types: **Accounts in any organizational directory and personal Microsoft accounts**
   - Redirect URI: platform **Single-page application (SPA)**, `https://<your-github-user>.github.io/focusforge/msal-redirect.html`
3. *API permissions → Add → Microsoft Graph → Delegated*: `Files.ReadWrite.AppFolder` and `User.Read`.
4. Copy the **Application (client) ID** into `DEFAULT_MICROSOFT_CLIENT_ID` in `vite.web.config.ts`, then push.

## Publishing for everyone (Google)

The app only asks for `drive.appdata` (non-sensitive), so Google review is not required. Fill in *Google Auth Platform → Branding*:

- home page `https://<user>.github.io/focusforge/`
- privacy policy `https://<user>.github.io/focusforge/privacy.html`
- authorised domain `<user>.github.io`

Then go to *Audience → Publish app*.
