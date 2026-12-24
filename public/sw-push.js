/* eslint-disable no-restricted-globals */
// Veridex Shield Service Worker Push Notification Handlers
// Imported into the Workbox-generated service worker via importScripts.

function sanitizeNotificationTargetUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return '/?alerts=open';
  }
  try {
    const resolved = new URL(rawUrl, self.location.origin);
    if (resolved.origin !== self.location.origin) {
      return '/?alerts=open';
    }
    return resolved.pathname + resolved.search + resolved.hash;
  } catch {
    return '/?alerts=open';
  }
}

function clampPlainText(value, maxLen, fallback) {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\u0000-\u001F\u007F]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1)}…` : cleaned;
}

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      try {
        payload = { body: event.data.text() };
      } catch {
        payload = {};
      }
    }
  }

  const region = payload.region === 'INDIA' ? 'INDIA' : 'GLOBAL';
  const title = clampPlainText(
    payload.title,
    120,
    `Veridex Intel • ${region} Cyber Advisory`
  );
  const body = clampPlainText(
    payload.body || payload.summary,
    200,
    'A verified cyber-defense advisory was just published. Tap to inspect.'
  );
  const url = sanitizeNotificationTargetUrl(payload.url);
  const tag = clampPlainText(payload.tag || payload.id, 64, 'veridex-threat-alert');

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag,
      renotify: true,
      data: {
        url,
        region,
      },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetPath = sanitizeNotificationTargetUrl(
    event.notification && event.notification.data && event.notification.data.url
  );
  const fullTargetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            client.postMessage({ type: 'VERIDEX_OPEN_ALERTS', url: targetPath });
            if ('navigate' in client && !client.url.includes('alerts=open')) {
              return client.navigate(fullTargetUrl).then(() => client.focus()).catch(() => client.focus());
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(fullTargetUrl);
        }
        return undefined;
      })
  );
});
