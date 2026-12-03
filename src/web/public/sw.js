// FocusForge web app – offline cache.
// Pages: network first (so updates arrive), cached copy when offline.
// Built assets have hashed names, so they are cached forever once fetched.
const CACHE = 'focusforge-v3'

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest', './icons/icon-192.png'])))
  self.skipWaiting()
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  // Only our own files; Google sign-in and Drive sync always go to the network.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    e.respondWith(
      // Skip the browser's HTTP cache so a new version shows on the next open.
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          // Only the app page itself is the offline fallback (not privacy.html or the sign-in page).
          const isApp = /\/(index\.html)?$/.test(url.pathname)
          if (res.ok && isApp) {
            const copy = res.clone()
            void caches.open(CACHE).then((c) => c.put('./index.html', copy))
          }
          return res
        })
        .catch(() => caches.match(/\/(index\.html)?$/.test(url.pathname) ? './index.html' : req).then((hit) => hit || caches.match('./index.html')))
    )
    return
  }

  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone()
            void caches.open(CACHE).then((c) => c.put(req, copy))
          }
          return res
        })
    )
  )
})

// Tapping a timer notification brings the app back.
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => (list[0] ? list[0].focus() : self.clients.openWindow('./#/timer')))
  )
})
