/**
 * Builds the installable web app (PWA) into dist-web/.
 *
 *   npm run build:web      → static files, host anywhere (GitHub Pages is set up in .github/workflows/pages.yml)
 *   npm run dev:web        → local dev server
 *
 * Google sync needs an OAuth client of type "Web application" – provide its
 * client id via FOCUSFORGE_GOOGLE_WEB_CLIENT_ID (see docs/WEB_APP.md).
 * Without it the web app works fully, just without sync.
 */
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const root = __dirname
// "FocusForge Web" OAuth client (project My-Personal-Projects, origin https://siansari11.github.io).
// Client ids are public by design; override with FOCUSFORGE_GOOGLE_WEB_CLIENT_ID for a fork.
const DEFAULT_WEB_CLIENT_ID = '315205021394-r7rn00c0gg1n3p96ka85kk1cqckktp92.apps.googleusercontent.com'
const clientId = process.env.FOCUSFORGE_GOOGLE_WEB_CLIENT_ID || DEFAULT_WEB_CLIENT_ID
// Feature: Microsoft sync – "FocusForge" app registration (Single-page application). Empty = button hidden.
const DEFAULT_MICROSOFT_CLIENT_ID = ''
const microsoftClientId = process.env.FOCUSFORGE_MICROSOFT_CLIENT_ID || DEFAULT_MICROSOFT_CLIENT_ID

export default defineConfig({
  root: resolve(root, 'src/web'),
  // Relative paths so the app works at https://<user>.github.io/<repo>/ as well as at a custom domain.
  base: './',
  publicDir: resolve(root, 'src/web/public'),
  define: { __FF_GOOGLE_WEB_CLIENT_ID__: JSON.stringify(clientId), __FF_MICROSOFT_CLIENT_ID__: JSON.stringify(microsoftClientId) },
  resolve: {
    alias: {
      '@shared': resolve(root, 'src/shared'),
      '@renderer': resolve(root, 'src/renderer/src')
    }
  },
  plugins: [react()],
  build: {
    outDir: resolve(root, 'dist-web'),
    rollupOptions: { input: { main: resolve(root, 'src/web/index.html'), msal: resolve(root, 'src/web/msal-redirect.html') } },
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500
  }
})
