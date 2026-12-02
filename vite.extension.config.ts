/**
 * Builds the Chrome extension (Manifest V3) into dist-extension/.
 *
 *   npm run build:extension
 *
 * Google sign-in needs an OAuth client of type "Chrome extension". Provide its
 * client id via FOCUSFORGE_GOOGLE_EXTENSION_CLIENT_ID or extension.config.json
 * (git-ignored) – see docs/GOOGLE_SYNC_SETUP.md. Without it the extension
 * still works fully offline; only sync is disabled.
 */
import fs from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import pkg from './package.json'

const root = __dirname
const keyInfo = JSON.parse(fs.readFileSync(resolve(root, 'src/extension/extension-key.json'), 'utf8')) as { key: string; id: string }

function googleClientId(): string {
  if (process.env.FOCUSFORGE_GOOGLE_EXTENSION_CLIENT_ID) return process.env.FOCUSFORGE_GOOGLE_EXTENSION_CLIENT_ID
  const file = resolve(root, 'extension.config.json')
  if (fs.existsSync(file)) return (JSON.parse(fs.readFileSync(file, 'utf8')) as { googleClientId?: string }).googleClientId ?? ''
  return ''
}

function manifestPlugin(): Plugin {
  return {
    name: 'focusforge-manifest',
    generateBundle() {
      const clientId = googleClientId()
      const manifest = {
        manifest_version: 3,
        name: 'FocusForge',
        short_name: 'FocusForge',
        version: pkg.version,
        description: 'Pomodoro timer & task planner. Today widget in your toolbar, full app in a tab, synced with your Google account.',
        // Fixed public key → fixed extension id (needed for the Google OAuth client).
        key: keyInfo.key,
        icons: { '16': 'icons/icon.png', '48': 'icons/icon.png', '128': 'icons/icon.png' },
        action: { default_title: 'FocusForge – Today', default_popup: 'popup.html', default_icon: 'icons/icon.png' },
        background: { service_worker: 'background.js', type: 'module' },
        permissions: ['storage', 'unlimitedStorage', 'alarms', 'notifications', 'identity'],
        host_permissions: ['https://www.googleapis.com/*', 'https://openidconnect.googleapis.com/*', 'https://oauth2.googleapis.com/*'],
        oauth2: {
          client_id: clientId || 'NOT_CONFIGURED',
          scopes: ['https://www.googleapis.com/auth/drive.appdata', 'openid', 'email']
        },
        commands: {
          _execute_action: { suggested_key: { default: 'Alt+Shift+F' }, description: 'Open the Today widget' }
        }
      }
      this.emitFile({ type: 'asset', fileName: 'manifest.json', source: JSON.stringify(manifest, null, 2) })
      this.emitFile({ type: 'asset', fileName: 'icons/icon.png', source: fs.readFileSync(resolve(root, 'resources/icon.png')) })
      if (!clientId) this.warn('No Google OAuth client id – sync will be disabled in this build (see docs/GOOGLE_SYNC_SETUP.md).')
    }
  }
}

export default defineConfig({
  root: resolve(root, 'src/extension'),
  base: './',
  resolve: {
    alias: {
      '@shared': resolve(root, 'src/shared'),
      '@renderer': resolve(root, 'src/renderer/src')
    }
  },
  plugins: [react(), manifestPlugin()],
  build: {
    outDir: resolve(root, 'dist-extension'),
    emptyOutDir: true,
    modulePreload: { polyfill: false },
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      input: {
        app: resolve(root, 'src/extension/app.html'),
        popup: resolve(root, 'src/extension/popup.html'),
        background: resolve(root, 'src/extension/background.ts')
      },
      output: {
        entryFileNames: (chunk) => (chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js')
      }
    }
  }
})
