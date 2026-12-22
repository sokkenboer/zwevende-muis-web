'use strict';
/* v2.2: updates betrouwbaar. Netwerk-eerst met cache:'no-store', zodat een
   oude HTTP-cache nooit een oude versie blijft serveren; cache alleen als
   offline-vangnet. Nieuwe SW activeert direct (skipWaiting + claim) en
   ruimt alle oude caches op. */
var CACHE = 'zwevende-muis-web-v2.2';
var KERN = ['./', './index.html', './app.js?v=2.2', './sync.js?v=2.2',
  './manifest.webmanifest?v=2.2', './muis-icon.svg?v=2.2', './avatar.svg?v=2.2'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(KERN.map(function (u) {
      return fetch(u, { cache: 'no-store' }).then(function (r) {
        if (r && r.ok) return c.put(u, r);
      }).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-store' }).then(function (r) {
    if (r && r.ok) {
      var kopie = r.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, kopie); });
    }
    return r;
  }).catch(function () {
    return caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
      return hit || caches.match('./index.html');
    });
  }));
});
