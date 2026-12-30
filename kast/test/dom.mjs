// DOM-harness hele RR webapp: alle schermen/knoppen inventariseren
// en de code-flow oefenen zonder browser. Geen toesteltest.
import { readFileSync } from "fs";
import vm from "vm";
import assert from "assert";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const pakket = readFileSync(new URL("../pakket.js", import.meta.url), "utf8");

// Inventaris: elk id in de pagina, elke handler in app.js.
const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
assert.equal(new Set(ids).size, ids.length, "dubbele ids");
for (const nodig of ["blauw", "blauw-zelftest", "code", "code-veld",
    "code-herhaal", "code-open", "zelftest", "foto", "foto-kast",
    "foto-hart", "foto-speel", "foto-toetsenbord", "kast-menu",
    "zoek", "voorbeeld", "typ", "verhaal", "verhaal-x",
    "eigen-bestand"]) {
  assert.ok(ids.includes(nodig), "scherm/knop mist: " + nodig);
}
assert.ok(!html.includes('id="overzicht"') &&
  !html.includes('id="kast-overzicht"'),
  "geen paarse balken-hoofdscherm");
assert.ok(html.includes('rel="manifest"'), "manifest gekoppeld");
assert.ok(app.includes('versie: "v1.6"'), "versie-marker v1.6");
assert.ok(!/SLEUTEL_A|SLEUTEL_B|pakSleutel/.test(app + pakket),
  "geen pakketsleutel in publieke code");

// Fake DOM met alleen wat app.js bij start en in de code-flow raakt.
class El {
  constructor(id) {
    this.id = id; this.children = []; this.style = {};
    this.classList = { _s: new Set(),
      toggle: (c, aan) => aan ? this.classList._s.add(c)
        : this.classList._s.delete(c),
      contains: (c) => this.classList._s.has(c) };
    this.listeners = {}; this.value = ""; this.textContent = "";
    this.hidden = false; this.src = "";
  }
  addEventListener(soort, fn) {
    (this.listeners[soort] ||= []).push(fn);
  }
  async click() {
    for (const fn of this.listeners.click || []) await fn();
  }
  focus() {} blur() {}
  appendChild(k) { this.children.push(k); return k; }
  set innerHTML(v) { if (!v) this.children = []; }
  get innerHTML() { return ""; }
}
const elementen = new Map(ids.map((id) => [id, new El(id)]));
const schermen = [...html.matchAll(
  /<section id="([^"]+)" class="scherm"/g)].map((m) => m[1]);
const opslag = new Map();
const sandbox = {
  console, setTimeout, clearTimeout, setInterval, clearInterval,
  TextEncoder, TextDecoder, URL, Blob, Map, Set, Promise, Date,
  Math, JSON, Uint8Array, ArrayBuffer, crypto: globalThis.crypto,
  navigator: { onLine: true }, btoa, atob, Buffer,
  localStorage: {
    getItem: (k) => opslag.get(k) ?? null,
    setItem: (k, v) => opslag.set(k, String(v)),
  },
  indexedDB: { open: () => { throw new Error("geen idb in harness"); } },
  fetch: async () => { throw new Error("geen net in harness"); },
  document: {
    getElementById: (id) => elementen.get(id),
    querySelectorAll: (sel) => sel === ".scherm"
      ? schermen.map((id) => elementen.get(id))
      : sel === ".versie-tekst"
        ? [new El("versie1"), new El("versie2")] : [],
    createElement: () => new El("nieuw"),
  },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.runInNewContext(pakket, sandbox);
vm.runInNewContext(app, sandbox);
const actief = () => schermen.filter(
  (id) => elementen.get(id).classList.contains("actief"));
const wacht = async (scherm) => {
  for (let i = 0; i < 100; i++) {
    if (actief().includes(scherm)) return;
    await new Promise((r) => setTimeout(r, 50));
  }
};

// Start in de browser: code-scherm, eerste keer instellen.
assert.deepEqual(actief(), ["code"]);
assert.equal(elementen.get("code-herhaal").hidden, false);

// Te korte / niet-gelijke code: alleen saaie zelftest.
elementen.get("code-veld").value = "ab";
elementen.get("code-herhaal").value = "ab";
await elementen.get("code-open").click();
assert.deepEqual(actief(), ["zelftest"]);

// Terug naar blauw, opnieuw: code instellen lukt, kast start de
// koppeling (in de harness zonder net: eerlijke fout, geen kast).
await elementen.get("zelftest-terug").click();
assert.deepEqual(actief(), ["blauw"]);
await elementen.get("blauw-zelftest").click();
assert.deepEqual(actief(), ["code"]);
elementen.get("code-veld").value = "TestCode";
elementen.get("code-herhaal").value = "testcode";
await elementen.get("code-open").click();
await wacht("bezig");
for (let i = 0; i < 100 &&
    elementen.get("bezig-tekst").textContent === "Kast openen";
    i++) await new Promise((r) => setTimeout(r, 50));
assert.deepEqual(actief(), ["bezig"]);
assert.match(elementen.get("bezig-titel").textContent +
  elementen.get("bezig-tekst").textContent,
  /Koppelen nodig|Openen lukte niet/);
assert.ok(opslag.has("rr-code-hash"), "alleen hash bewaard");
assert.ok(![...opslag.values()].join(" ").includes("testcode"),
  "code zelf nergens bewaard");

// Sluiten wist en gaat terug naar blauw; verkeerde code daarna
// geeft alleen de saaie zelftest, geen kast.
await elementen.get("bezig-sluit").click();
assert.deepEqual(actief(), ["blauw"]);
await elementen.get("blauw-zelftest").click();
assert.equal(elementen.get("code-herhaal").hidden, true);
elementen.get("code-veld").value = "fout";
await elementen.get("code-open").click();
await wacht("zelftest");
assert.deepEqual(actief(), ["zelftest"]);

console.log("DOM-harness ok: " + schermen.length + " schermen, " +
  ids.length + " ids, code-flow + blauw + zelftest geoefend");

// Telefoon + tablet: viewport, kleine-schermregels, geen vaste
// breedtes die op een telefoon buiten beeld vallen.
assert.ok(html.includes("width=device-width"), "viewport");
assert.ok(html.includes("@media (max-width: 520px)"),
  "telefoonregels aanwezig");
assert.ok(html.includes("width: min(320px, 92vw)") ||
  html.includes("width: min(300px, 94vw)"), "menu past op telefoon");
assert.ok(!/width:\s*(6[4-9]\d|[7-9]\d\d|\d{4,})px/.test(html),
  "geen vaste brede blokken");
console.log("Telefoon/tablet-layoutregels ok");
