// Installable web app: give the shared React app its `window.api`, then start it.
import { createWebApi } from './webApi'

window.api = createWebApi()
void import('@renderer/main')

// Offline support + "Install app". Skipped in `vite dev` so hot reload isn't cached.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('sw.js'))
}
