'use strict';
/* v2.15: updates echt betrouwbaar, ook tegen de GitHub Pages-CDN.
   Robert bleef 2026-12-22 op v2.3 hangen terwijl v2.4 al gepusht was:
   Pages serveerde minutenlang de oude bestanden uit CDN-cache, en
   cache:'no-store' omzeilt alleen de browsercache, niet de CDN.
   Daarom haalt deze SW navigatie en codebestanden op met een unieke
   query (?_zm=<tijd>): dat adres staat nooit in de CDN-cache, dus het
   antwoord komt altijd vers van de server. Cache blijft alleen als
   offline-vangnet. Nieuwe SW activeert direct (skipWaiting + claim)
   en ruimt alle oude caches op. */
var CACHE = 'zwevende-muis-web-v2.15';
var KERN = ['./', './index.html', './app.js?v=2.15', './sync.js?v=2.15',
  './versie.json', './manifest.webmanifest?v=2.15',
  './muis-icon.svg?v=2.15', './avatar.svg?v=2.15'];

function versAdres(url) {
  var u = new URL(url, self.location.href);
  u.searchParams.set('_zm', Date.now().toString(36) + Math.random().toString(36).slice(2, 7));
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
