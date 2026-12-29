// Ch-Ching offline cache and notifications. Bump VERSION whenever a file changes so phones pick up the update.
var VERSION = 'chching-v1.4.0';
var FILES = ['./', './index.html', './privacy.html', './css/styles.css', './js/config.js', './js/money.js', './js/cloud.js', './js/app.js', './vendor/supabase.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png', './icons/logo.svg', './icons/logo-256.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return /^chching-v/.test(k) && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// Network first so updates arrive; the cache is for when the phone is offline.
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || /\/version\.json$/.test(url.pathname)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(function (res) {
    if (res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(e.request, copy); }); }
    return res;
  }).catch(function () { return caches.open(VERSION).then(function (c) { return c.match(e.request).then(function (r) { return r || c.match('./index.html'); }); }); }));
});
// A push from the Ch-Ching server. The number on the app icon is how many notifications are unread.
self.addEventListener('push', function (e) {
  var m = {};
  try { m = e.data ? e.data.json() : {}; } catch (err) { m = { body: e.data ? e.data.text() : '' }; }
  var jobs = [self.registration.showNotification(m.title || 'Ch-Ching', { body: m.body || '', tag: m.tag || 'chching', icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', data: { url: './' } })];
  if (typeof m.badge === 'number' && self.navigator.setAppBadge) jobs.push((m.badge > 0 ? self.navigator.setAppBadge(m.badge) : self.navigator.clearAppBadge()).catch(function () {}));
  e.waitUntil(Promise.all(jobs));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) if ('focus' in list[i]) return list[i].focus();
    return self.clients.openWindow('./');
  }));
});
