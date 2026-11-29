// Service worker de Bavard : reçoit les notifications push et ouvre le chat au clic.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch {}
  event.waitUntil((async () => {
    // Pas de notification si le chat est déjà ouvert et visible
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!data.force && wins.some((w) => w.visibilityState === 'visible' && w.focused)) return;
    await self.registration.showNotification(data.title || 'Bavard', {
      body: data.body || 'Nouveau message',
      // Grande icône (couleur) + badge Android (blanc sur transparent, sinon Android l'ignore)
      icon: new URL('icon-192.png', self.registration.scope).href,
      badge: new URL('badge-96.png', self.registration.scope).href,
      tag: data.call ? 'bavard-call' : 'bavard',
      renotify: true,
      // Appel : reste affichée et vibre comme une sonnerie
      requireInteraction: !!data.call,
      vibrate: data.call ? [400, 200, 400, 200, 400, 200, 400] : undefined,
      data: { url: data.url || self.registration.scope },
    });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || self.registration.scope;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = wins.find((w) => w.url.startsWith(self.registration.scope));
    if (existing) return existing.focus();
    return self.clients.openWindow(url);
  })());
});
