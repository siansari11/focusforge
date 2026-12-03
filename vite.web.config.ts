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
const clientId = process.env.FOCUSFORGE_GOOGLE_WEB_CLIENT_ID ?? ''

export default defineConfig({
  root: resolve(root, 'src/web'),
  // Relative paths so the app works at https://<user>.github.io/<repo>/ as well as at a custom domain.
  base: './',
  publicDir: resolve(root, 'src/web/public'),
  define: { __FF_GOOGLE_WEB_CLIENT_ID__: JSON.stringify(clientId) },
  resolve: {
    alias: {
      '@shared': resolve(root, 'src/shared'),
      '@renderer': resolve(root, 'src/renderer/src')
    }
  },
  plugins: [react()],
  build: {
    outDir: resolve(root, 'dist-web'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500
  }
})
