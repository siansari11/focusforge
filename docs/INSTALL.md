# Installing FocusForge on Windows

## 1. Run the installer

Double-click **`FocusForge-Setup-<version>.exe`**.

1. If Windows SmartScreen shows "Windows protected your PC", click **More info**, then **Run anyway**. The installer isn't code-signed with a paid certificate.
2. Keep the suggested folder (or choose another) and click **Install**. No administrator rights are needed.
3. Click **Finish**. FocusForge starts on its own.

The installer adds Desktop and Start-menu shortcuts and an uninstaller (*Settings → Apps → FocusForge*). Uninstalling keeps your data.

## 2. The setup wizard (first start)

| Step | What you do |
|---|---|
| **Welcome** | Click **Get started**, or **Skip setup** to go straight in. |
| **Your workday** | Defaults are filled in. Pick a preset (25/5, 50/10, 15/3) if you like, then click **Next**. The Today widget and "start with Windows" are on by default. |
| **Google sync** | Choose **Not now** to keep everything on this computer, or **Yes** and follow A → B → C below. |
| **Chrome** | Optional: add FocusForge to Chrome (see below). |
| **Done** | Click **Start using FocusForge**. |

### Google sync in the wizard

You need a Google Cloud project with a **Desktop app** OAuth client.

- **A · Connect client.** Click **Open Google Cloud clients**, open your Desktop app client, and use **Download JSON**. If the download isn't offered, use **Add secret**, then download.
  - Back in the wizard, click **Choose downloaded file…**. FocusForge reads the client ID, secret and project from the file.
  - Alternatively, copy the ID or secret and click **Paste from clipboard**.
- **B · Allow it.** Use the two buttons, which open the right pages for your project:
  - **Enable Google Drive API**.
  - **Publish app**, or add your Gmail address as a test user.
- **C · Sign in.** Click **Sign in with Google** and approve in your browser.
  - If Google says "Google hasn't verified this app", click **Continue**. It's your own app.

If anything is missing, the wizard tells you exactly what, with a button that opens the page that fixes it.

### Chrome extension in the wizard

The extension is already inside the installation, so you don't need GitHub or to build anything.

1. Click **Copy** next to the Item ID, then **Create client**. Choose type **Chrome extension**, paste the Item ID, and create it.
2. Back in the wizard, click **Choose downloaded file…** or **Paste client ID**.
3. Click **Prepare & open Chrome extensions**. Then, in Chrome:
   1. switch on **Developer mode** (top right);
   2. click **Load unpacked**;
   3. paste the folder path (it's on your clipboard via **Copy folder path**);
   4. click **Select Folder**.
4. Pin 🍅 FocusForge, open it, then click **Settings → Sign in with Google**.

## Changing things later

Everything the wizard set is an ordinary setting:

- **Settings → Google account sync:** change the Google client (another file, or paste), sign out or in, sync now.
- **Settings → Chrome extension:** change the extension client, re-prepare the folder, or open Chrome's extensions page. After changing the client, click ↻ on FocusForge in `chrome://extensions`.
- **Settings → Run setup wizard again:** go through the whole thing again at any time.

## Building the installer yourself

```bash
npm install
npm run dist        # → dist/FocusForge-Setup-<version>.exe
```

If the build fails with *"Cannot create symbolic link"*, either turn on Windows **Developer Mode**, or use `npm run dist:nosign`. The `nosign` build works, but the exe keeps the default Electron icon.
