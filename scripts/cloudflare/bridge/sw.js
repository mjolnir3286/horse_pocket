// Replaces {{appName}}'s service worker at horsepocket.com/{{appId}}/ now that the app has moved (#228).
// It drops the old cached app shell so the bridge page loads. It has no fetch handler, so every
// request goes straight to the network, and it never touches IndexedDB or localStorage.
const SHELL_PREFIX = '{{appId}}-shell-';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(SHELL_PREFIX)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});
