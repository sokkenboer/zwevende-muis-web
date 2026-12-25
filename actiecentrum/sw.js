'use strict';
/* Actiecentrum v1.0: updates echt binnen, ook tegen Pages-CDN-cache.
   Codebestanden met unieke query ophalen, cache alleen offline-vangnet,
   nieuwe SW activeert direct en ruimt oude caches op. */
var CACHE = 'actiecentrum-v1.0';
var KERN = ['./', './index.html', './app.js?v=1.0', './manifest.webmanifest?v=1.0',
  './icon.svg?v=1.0', './icon.svg?v=1.0'];
function versAdres(url) {
  var u = new URL(url, self.location.href);
  u.searchParams.set('_ac', Date.now().toString(36) + Math.random().toString(36).slice(2, 7));
  return u.href;
}
function isCode(url) {
  return url.pathname.endsWith('/') || /\.(html|js|json|webmanifest)$/.test(url.pathname);
}
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(KERN.map(function (u) {
      return fetch(versAdres(u), { cache: 'no-store' }).then(function (r) {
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
  var doel = isCode(url) ? versAdres(e.request.url) : e.request.url;
  e.respondWith(fetch(doel, { cache: 'no-store' }).then(function (r) {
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
