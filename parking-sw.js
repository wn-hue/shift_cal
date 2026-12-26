/* Work Routine web release: meal-kw-1 */
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('push', event => {
    let data;
    try { data = event.data?.json(); } catch { return; }
    if (data?.route !== 'meal' || (data.expiresAt && Date.now() > data.expiresAt)) return;
    event.waitUntil(self.registration.showNotification(data.title, {
        body: data.body,
        tag: data.tag || 'meal-keyword',
        icon: '/work-routine-touch-icon.png?v=20261102',
        data: { route: 'meal' }
    }));
});

self.addEventListener('notificationclick', event => {
    event.notification.close();
    if (event.notification.data?.route !== 'meal') return;

    event.waitUntil((async () => {
        const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (const client of windows) {
            const url = new URL(client.url);
            if (url.origin !== self.location.origin) continue;
            if (!['/app', '/app.html', '/index', '/index.html'].includes(url.pathname)) continue;
            await client.focus();
            client.postMessage({ type: 'OPEN_MEAL' });
            return;
        }
        await self.clients.openWindow('/app?meal=1');
    })());
});
