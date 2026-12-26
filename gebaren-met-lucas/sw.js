"use strict";
const CACHE = "gebaren-met-lucas-v0.4.12-1";
const ASSETS = ["./", "index.html", "manifest.webmanifest", "icon.svg"];
const VIDEO_ASSETS = ["melk","auto","bal","boek","ballon","kat","eten","drinken","slapen","spelen","klaar","helpen","pijn","opnieuw"]
  .map(w => "videos/" + w + ".js");


// Echte PNG-iconen op het toestel genereren (GitHub-koppeling kan geen binaire bestanden plaatsen).
const ICON_SIZES = {
  "icons/icon-192.png": 192,
  "icons/icon-512.png": 512,
  "icons/icon-maskable-512.png": 512,
  "icons/apple-touch-icon.png": 180
};
async function makeIconPng(size) {
  const s = size / 512;
  const canvas = new OffscreenCanvas(size, size);
  const c = canvas.getContext("2d");
  c.fillStyle = "#0b1220"; c.fillRect(0, 0, size, size);
  c.fillStyle = "#2f6fed";
  c.beginPath(); c.roundRect(56*s, 420*s, 400*s, 52*s, 26*s); c.fill();
  const tri = (pts, color) => { c.fillStyle = color; c.beginPath();
    c.moveTo(pts[0]*s, pts[1]*s); c.lineTo(pts[2]*s, pts[3]*s); c.lineTo(pts[4]*s, pts[5]*s);
    c.closePath(); c.fill(); };
  tri([118,210, 96,92, 208,148], "#e07f2e");
  tri([394,210, 416,92, 304,148], "#e07f2e");
  tri([132,188, 120,122, 184,154], "#f6c48f");
  tri([380,188, 392,122, 328,154], "#f6c48f");
  c.fillStyle = "#f59e42";
  c.beginPath(); c.ellipse(256*s, 262*s, 162*s, 146*s, 0, 0, Math.PI*2); c.fill();
  c.strokeStyle = "#d97a26"; c.lineWidth = 15*s; c.lineCap = "round";
  for (const x of [190, 256, 322]) { c.beginPath(); c.moveTo(x*s, 132*s); c.lineTo(x*s, 180*s); c.stroke(); }
  for (const x of [192, 320]) {
    c.fillStyle = "#26324a"; c.beginPath(); c.arc(x*s, 246*s, 19*s, 0, Math.PI*2); c.fill();
    c.fillStyle = "#fff"; c.beginPath(); c.arc((x+7)*s, 239*s, 6*s, 0, Math.PI*2); c.fill();
  }
  tri([238,300, 274,300, 256,322], "#e56b8c");
  c.strokeStyle = "#26324a"; c.lineWidth = 9*s;
  c.beginPath(); c.arc(226*s, 318*s, 30*s, 0.15*Math.PI, 0.85*Math.PI); c.stroke();
  c.beginPath(); c.arc(286*s, 318*s, 30*s, 0.15*Math.PI, 0.85*Math.PI); c.stroke();
  c.strokeStyle = "#f6c48f";
  for (const [x1,y1,x2,y2] of [[52,282,140,296],[60,330,142,318],[460,282,372,296],[452,330,370,318]]) {
    c.beginPath(); c.moveTo(x1*s, y1*s); c.lineTo(x2*s, y2*s); c.stroke();
  }
  const star = (cx, cy, r, color) => { c.fillStyle = color; c.beginPath();
    for (let i=0;i<8;i++){ const a=Math.PI/4*i-Math.PI/2, rad=i%2?r*0.32:r;
      const x=(cx+rad*Math.cos(a))*s, y=(cy+rad*Math.sin(a))*s;
      i?c.lineTo(x,y):c.moveTo(x,y); }
    c.closePath(); c.fill(); };
  star(82, 82, 34, "#ffd94d"); star(440, 68, 26, "#ffd94d"); star(462, 170, 18, "#9dbfff");
  const blob = await canvas.convertToBlob({type: "image/png"});
  return new Response(blob, {headers: {"Content-Type": "image/png"}});
}

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE).then(cache =>
      cache.addAll(ASSETS)
        .then(() => Promise.all(VIDEO_ASSETS.map(u => cache.add(u).catch(() => {}))))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  const path = new URL(req.url).pathname;
  const iconKey = Object.keys(ICON_SIZES).find(k => path.endsWith("/" + k) || path.endsWith(k));
  if (iconKey) {
    event.respondWith(
      caches.match(req).then(cached => cached || makeIconPng(ICON_SIZES[iconKey]).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(cache => cache.put(req, copy));
        return res;
      }).catch(() => fetch("icon.svg")))
    );
    return;
  }
  if (path.endsWith("config.json") || path.endsWith("voorbeeld.json")) {
    event.respondWith(fetch(req, {cache:"no-store"}).catch(() => caches.match(req)));
    return;
  }
  if (req.mode === "navigate") {
    // Pagina: eerst netwerk (snelle updates), anders cache.
    event.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(cache => cache.put("index.html", copy));
        return res;
      }).catch(() => caches.match("index.html"))
    );
    return;
  }
  // Bestanden: cache eerst, op de achtergrond verversen.
  event.respondWith(
    caches.match(req).then(cached => {
      const network = fetch(req).then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
