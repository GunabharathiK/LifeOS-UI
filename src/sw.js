/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

// Only the app shell is cached. API responses are private and always come from the server.
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html'), { denylist: [/^\/api\//] }));

self.addEventListener('message', (e) => { if (e.data?.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  const data = event.data?.json() ?? {};
  event.waitUntil(self.registration.showNotification(data.title ?? 'Reminder', {
    body: data.body, tag: data.id, icon: '/icon-192.png', badge: '/icon-192.png', data,
    actions: [...(data.canComplete ? [{ action: 'complete', title: 'Done' }] : []), { action: 'snooze', title: 'Snooze 10 min' }],
  }));
});

const act = (id, body) => fetch(`/api/notifications/${id}/action`, {
  method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'mlo' }, body: JSON.stringify(body),
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { id, link = '/' } = event.notification.data ?? {};
  event.waitUntil((async () => {
    if (id && event.action) {
      const res = await act(id, event.action === 'snooze' ? { action: 'snooze', minutes: 10 } : { action: 'complete' }).catch(() => null);
      if (res?.ok) return;
    }
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (windows[0]) { await windows[0].focus(); await windows[0].navigate(link); } else await self.clients.openWindow(link);
  })());
});
