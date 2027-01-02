self.addEventListener('push', event => {
  let payload;
  try { payload = event.data?.json()?.data; } catch { return; }
  if (payload?.tag !== 'dblue-inbox') return;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) client.postMessage({ type: 'DBLUE_INBOX_UPDATED' });
    if (windows.some(client => client.visibilityState === 'visible')) return;
    await self.registration.showNotification('Dblue update', {
      body: 'Open your Inbox to view the update.',
      icon: '/favicon.ico',
      tag: 'dblue-inbox',
    });
  })());
});

self.addEventListener('notificationclick', event => {
  if (event.notification.tag !== 'dblue-inbox') return;
  event.notification.close();
  event.waitUntil((async () => {
    const url = new URL('/inbox', self.location.origin).href;
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(client => client.url === url);
    if (existing) await existing.focus();
    else await self.clients.openWindow(url);
  })());
});
