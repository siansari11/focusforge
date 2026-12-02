# Google account sync & the Chrome extension: setup

> **Using the installer?** The app's setup wizard walks you through all of this: you choose downloaded files instead of typing, and it opens the right Google Cloud pages for you. See [INSTALL.md](INSTALL.md). This page is the detailed reference.

FocusForge can keep all your data (tasks, projects, timelines, focus history and settings) in **one small file in your Google account**. Sign in with the same Google account in the desktop app and in the Chrome extension, and both use the same data.

- **Where the file lives:** `focusforge-data.json` in the hidden **app-data folder** of your Google Drive. It doesn't appear in your Drive file list. Only FocusForge (your own Google Cloud project) can read it, and it uses only a few KB of your Google storage.
- **Why Drive and not Gmail:** Gmail can't store app files. Google Drive is the storage that comes with every Gmail account, and you sign in with the same Google account.
- **Permission requested:** `drive.appdata`, which allows access only to FocusForge's own hidden folder, plus your e-mail address so the app can show which account is connected. FocusForge can't see any of your other Drive files or your mail.

Because this is your own copy of an open-source app, you register it with Google once (about 10 minutes). After that, signing in is one click on each device.

---

## 1. Create a Google Cloud project

1. Open <https://console.cloud.google.com/> and sign in with your Gmail account.
2. Use the project picker (top left) to create a **New project** named `FocusForge`.
3. Go to **APIs & Services → Library**, search for **Google Drive API**, and click **Enable**.

## 2. Configure the consent screen

Go to **APIs & Services → OAuth consent screen**. In newer consoles this is under **Google Auth Platform**.

1. **Branding:** app name `FocusForge`, plus your e-mail as the support and developer contact.
2. **Audience:** user type **External**. While the app is in *Testing*, add your own Gmail address under **Test users**.
3. **Data access → Add or remove scopes:** add
   - `.../auth/drive.appdata`
   - `openid`
   - `.../auth/userinfo.email`
4. Optional but recommended: once sign-in works, click **Publish app** (Audience → *In production*).
   - These scopes are all non-sensitive, so Google doesn't require a review.
   - While the app is in *Testing*, Google expires the desktop sign-in after 7 days, and you would have to sign in again each week.

## 3. Desktop app: create a "Desktop app" client

1. Go to **APIs & Services → Credentials → Create credentials → OAuth client ID**.
2. Choose application type **Desktop app** and name it `FocusForge desktop`.
3. Copy the **Client ID** and **Client secret**.
4. In FocusForge, open **Settings → Google account sync**, paste both values, click **Save**, then **Sign in with Google**.
   - Your browser opens Google's consent page. Approve it and return to the app.

Alternatively, set the environment variables `FOCUSFORGE_GOOGLE_CLIENT_ID` and `FOCUSFORGE_GOOGLE_CLIENT_SECRET`.

> The "secret" of a desktop client isn't really secret: Google treats installed apps as public clients and protects the flow with PKCE. FocusForge still stores it only on your computer. Your sign-in (refresh token) is encrypted with Windows DPAPI via Electron `safeStorage`.

## 4. Chrome extension: create a "Chrome extension" client

The extension has a fixed ID: **`cjbnmdmlinkeggopcacbpjmmplbcgmfc`**. It is derived from the public key in `src/extension/extension-key.json`.

1. Go to **Credentials → Create credentials → OAuth client ID**.
2. Choose application type **Chrome extension** and set **Item ID** to `cjbnmdmlinkeggopcacbpjmmplbcgmfc`.
3. Copy the **Client ID**.
4. In the project folder, create `extension.config.json` (it is git-ignored):

   ```json
   { "googleClientId": "1234567890-abc123.apps.googleusercontent.com" }
   ```

5. Build the extension:

   ```bash
   npm run build:extension
   ```

> **Important:** both clients (desktop and extension) must be in the **same Google Cloud project**. Drive's app-data folder is shared per project, so this is what lets the two apps see the same file.

## 5. Install the extension in Chrome

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the `dist-extension` folder.
4. Pin FocusForge with the puzzle-piece icon, so the tomato appears in your toolbar.
5. Click the tomato, then **⤢** (open full app), then **Settings → Google account sync → Sign in with Google**.
   - Chrome uses the Google account your Chrome profile is signed in to, and asks you to approve once.

After you rebuild, click **↻ Reload** on the extension card in `chrome://extensions`. Your data stays: it is stored in the browser and in your Google account.

---

## How syncing behaves

| When | What happens |
|---|---|
| You edit anything | It's saved locally at once, and the workspace is marked *unsynced*. That mark is saved to disk immediately too. |
| Every 5 minutes | The sync window opens. If there are unsynced edits, FocusForge downloads the cloud file, merges, and uploads. If nothing changed, nothing is sent. |
| You close the app | **Desktop:** quitting waits up to 8 s to push pending edits. **Browser:** when the last FocusForge tab or popup closes, pending edits are pushed. |
| You sign out | Pending edits are pushed first, then the account is disconnected. |
| The app crashed, was killed, or the PC lost power | On the next start, the saved *unsynced* mark is found and those edits are pushed before anything else. In the browser this also happens when Chrome starts. |
| You open the app or switch to its window | A quick check (at most once a minute) picks up changes made on your other device. |
| Two devices edited at once | Changes merge per item and the newest edit wins. Deletions are tracked, so a deleted task doesn't come back. Focus history from both devices is combined. Device-specific settings (widget position, shortcuts) stay per device. |

You can see the current state at any time. The top bar shows "Synced 2 min ago" or "Changes pending · next sync in 3 min". **Settings → Google account sync** shows the account, the last sync, pending changes, the file size and a **Sync now** button.

## Troubleshooting

| Problem | Fix |
|---|---|
| `invalid_client` or `unauthorized_client` | The client type is wrong. The desktop app needs a **Desktop app** client, and the extension needs a **Chrome extension** client with item ID `cjbnmdmlinkeggopcacbpjmmplbcgmfc`. |
| "Access blocked: app has not completed verification" | Add your Gmail as a **Test user**, or publish the app (step 2.4). |
| Desktop asks you to sign in again after a week | The consent screen is still in *Testing*. Publish it (step 2.4). |
| Extension says "This build has no Google OAuth client id" | Create `extension.config.json` (step 4), run `npm run build:extension` again, and reload the extension. |
| Desktop and browser don't share data | Both OAuth clients must be in the **same** Cloud project, and you must sign in with the same Google account. |
| "Sync problem" badge | Hover over it, or open Settings, for the exact error. Edits stay marked unsynced and are retried in the next window. |
