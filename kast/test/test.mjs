// Node-test voor pakket.js met een dummy pakket: zelf een zip maken
// (stored + deflate), AES-GCM versleutelen als nonce|tag|ciphertext,
// daarna ontsleutel + zip + cataloguslogica controleren.
// Draaien: node test/test.mjs
import assert from "node:assert";
import { createRequire } from "node:module";
import zlib from "node:zlib";

const require = createRequire(import.meta.url);
const Pakket = require("../pakket.js");

// --- kleine zip-schrijver (alleen voor deze test) ---
const crcTabel = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTabel[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function maakZip(bestanden) {
  // bestanden: [{naam, data:Buffer, deflate:boolean}]
  const delen = [];
  const centraal = [];
  let offset = 0;
  for (const b of bestanden) {
    const naam = Buffer.from(b.naam, "utf8");
    const methode = b.deflate ? 8 : 0;
    const ingepakt = b.deflate ? zlib.deflateRawSync(b.data) : b.data;
    const crc = crc32(b.data);
    const lokaal = Buffer.alloc(30);
    lokaal.writeUInt32LE(0x04034b50, 0);
    lokaal.writeUInt16LE(20, 4);
    lokaal.writeUInt16LE(methode, 8);
    lokaal.writeUInt32LE(crc, 14);
    lokaal.writeUInt32LE(ingepakt.length, 18);
    lokaal.writeUInt32LE(b.data.length, 22);
    lokaal.writeUInt16LE(naam.length, 26);
    delen.push(lokaal, naam, ingepakt);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(methode, 10);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(ingepakt.length, 20);
    cd.writeUInt32LE(b.data.length, 24);
    cd.writeUInt16LE(naam.length, 28);
    cd.writeUInt32LE(offset, 42);
    centraal.push(cd, naam);
    offset += 30 + naam.length + ingepakt.length;
  }
  const cdStart = offset;
  const cdGrootte = centraal.reduce((s, d) => s + d.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(bestanden.length, 8);
  eocd.writeUInt16LE(bestanden.length, 10);
  eocd.writeUInt32LE(cdGrootte, 12);
  eocd.writeUInt32LE(cdStart, 16);
  return Buffer.concat([...delen, ...centraal, eocd]);
}

async function versleutelZoalsPakket(zipBytes, sleutelBytes) {
  const key = await crypto.subtle.importKey(
    "raw", sleutelBytes, { name: "AES-GCM" }, false, ["encrypt"]);
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const klaar = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce }, key, zipBytes));
  const ct = klaar.subarray(0, klaar.length - 16);
  const tag = klaar.subarray(klaar.length - 16);
  const uit = new Uint8Array(28 + ct.length);
  uit.set(nonce, 0);
  uit.set(tag, 12);
  uit.set(ct, 28);
  return uit;
}

// --- dummy gegevens ---
const sleutel = crypto.getRandomValues(new Uint8Array(32));
const catalogus = [
  { slug: "rood-jurkje", cat: "jurkjes", naam: "Rood jurkje",
    alleenFull: false, nieuw: false },
  { slug: "nieuw-setje", cat: "lingerie", naam: "Nieuw setje",
    alleenFull: true, nieuw: true }
];
const fotoA = Buffer.from("DUMMY-BEELD-A-" + "x".repeat(500));
const fotoAHoofd = Buffer.from("DUMMY-BEELD-A-HOOFD-" + "y".repeat(200));
const fotoB = Buffer.from("DUMMY-BEELD-B-" + "z".repeat(300));

const zip = maakZip([
  { naam: "catalog.json",
    data: Buffer.from(JSON.stringify(catalogus), "utf8"),
    deflate: true },
  { naam: "foto-rood-jurkje.webp", data: fotoA, deflate: false },
  { naam: "foto-rood-jurkje-hoofd.webp", data: fotoAHoofd, deflate: true },
  { naam: "foto-nieuw-setje.webp", data: fotoB, deflate: true }
]);

const pakket = await versleutelZoalsPakket(zip, sleutel);

// 1. Ontsleutelen + catalogus lezen
const gelezen = await Pakket.leesPakket(pakket, sleutel);
assert.equal(gelezen.catalogus.length, 2);
assert.equal(gelezen.catalogus[0].slug, "rood-jurkje");
assert.equal(gelezen.catalogus[0].alleenFull, false);
assert.equal(gelezen.catalogus[1].nieuw, true);
console.log("ok 1: ontsleutelen + catalogus");

// 2. Foto's uitpakken (stored, deflate, hoofd-variant)
const a = await Pakket.fotoBytes(gelezen.entries, "rood-jurkje", false);
assert.deepEqual(Buffer.from(a.bytes), fotoA);
const aHoofd = await Pakket.fotoBytes(gelezen.entries, "rood-jurkje", true);
assert.deepEqual(Buffer.from(aHoofd.bytes), fotoAHoofd);
const b = await Pakket.fotoBytes(gelezen.entries, "nieuw-setje", false);
assert.deepEqual(Buffer.from(b.bytes), fotoB);
const geenHoofd = await Pakket.fotoBytes(gelezen.entries, "nieuw-setje", true);
assert.equal(geenHoofd, null);
assert.equal(Pakket.mimeVanNaam(a.naam), "image/webp");
console.log("ok 2: foto's uitpakken (stored/deflate/hoofd)");

// 3. Catalogusregels: nieuw alleen onder Nieuw, weg verbergt,
//    goedgekeurd nieuw verschijnt in eigen categorie
const weg = new Set();
const toegevoegd = new Set();
assert.equal(Pakket.nieuwAantal(gelezen.catalogus, weg, toegevoegd), 1);
assert.deepEqual(
  Pakket.filterReeks(gelezen.catalogus, "lingerie", weg, toegevoegd), []);
assert.equal(
  Pakket.filterReeks(gelezen.catalogus, "nieuw", weg, toegevoegd).length, 1);
assert.equal(
  Pakket.filterReeks(gelezen.catalogus, null, weg, toegevoegd).length, 1);
toegevoegd.add("nieuw-setje");
assert.equal(Pakket.nieuwAantal(gelezen.catalogus, weg, toegevoegd), 0);
assert.equal(
  Pakket.filterReeks(gelezen.catalogus, "lingerie", weg, toegevoegd).length, 1);
weg.add("rood-jurkje");
assert.equal(
  Pakket.filterReeks(gelezen.catalogus, null, weg, toegevoegd).length, 1);
console.log("ok 3: catalogusregels nieuw/weg/goedgekeurd");

// 4. Eigen foto: versleutel/ontsleutel rondreis in pakketformaat
const eigen = Buffer.from("EIGEN-FOTO-BYTES");
const versleuteld = await Pakket.versleutelPakket(eigen, sleutel);
assert.ok(!Buffer.from(versleuteld).includes(eigen));
const terug = await Pakket.ontsleutelPakket(versleuteld, sleutel);
assert.deepEqual(Buffer.from(terug), eigen);
console.log("ok 4: eigen foto versleutel/ontsleutel rondreis");

// 5. Verkeerde sleutel faalt (tagcontrole)
const fout = crypto.getRandomValues(new Uint8Array(32));
await assert.rejects(() => Pakket.leesPakket(pakket, fout));
console.log("ok 5: verkeerde sleutel faalt");

// 6. Base64 rondreis (brug geeft sleutel als base64)
const b64 = Pakket.bytesNaarBase64(sleutel);
assert.deepEqual(Buffer.from(Pakket.base64NaarBytes(b64)), Buffer.from(sleutel));
console.log("ok 6: base64 rondreis");


// 7. Meer bruggen: parallelle banen, dummy-bus, dummy-sleutels.
// Verzoeken gaan versleuteld de bus in (ontsleutelbaar met de
// dummy-privésleutel, met baan+volgnummer), antwoorden tellen
// alleen met geldige handtekening, banen blokkeren elkaar niet.
{
  const oaep = await crypto.subtle.generateKey(
    { name: "RSA-OAEP", modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true, ["encrypt", "decrypt"]);
  const pss = await crypto.subtle.generateKey(
    { name: "RSA-PSS", modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true, ["sign", "verify"]);
  let bus = { v: 1, wensen: [], status: [], chat: [{ id: "blijft" }] };
  const fetchImpl = async (url, opt) => {
    if (opt && opt.method === "POST") {
      bus = JSON.parse(opt.body);
      return { ok: true, json: async () => bus };
    }
    return { ok: true, json: async () => JSON.parse(JSON.stringify(bus)) };
  };
  async function antwoord(id, tekst, vertraging) {
    await new Promise((r) => setTimeout(r, vertraging));
    const s = { id, status: "klaar", tekst, at: Date.now() };
    const kern = JSON.stringify(
      { id: s.id, status: s.status, tekst: s.tekst, at: s.at });
    s.sig = Pakket.bytesNaarBase64(new Uint8Array(
      await crypto.subtle.sign(
        { name: "RSA-PSS", saltLength: 32 }, pss.privateKey,
        new TextEncoder().encode(kern))));
    bus.status.push(s);
  }
  const brug = Pakket.maakBrug({
    busUrl: "https://dummy.invalid/bus", fetchImpl,
    oaepKey: oaep.publicKey, pssKey: pss.publicKey,
    pollMs: 20, timeoutMs: 5000 });
  const p1 = brug.stuur("typ", "eerste vraag");
  const p2 = brug.stuur("voorladen-1", "hoofdstuk A");
  const p3 = brug.stuur("voorladen-2", "hoofdstuk B");
  // Wacht tot alle drie versleuteld in de bus staan (schrijfketen).
  for (let i = 0; i < 100 && bus.wensen.length < 3; i++) {
    await new Promise((r) => setTimeout(r, 20));
  }
  assert.equal(bus.wensen.length, 3, "drie verzoeken in bus");
  assert.equal(bus.chat[0].id, "blijft", "andere arrays behouden");
  // Ontsleutel er een: baan + volgnummer + tekst kloppen, geen
  // leesbare tekst in de bus zelf.
  assert.ok(!JSON.stringify(bus).includes("eerste vraag"));
  const entry = bus.wensen[0];
  const aesRuw = await crypto.subtle.decrypt(
    { name: "RSA-OAEP" }, oaep.privateKey,
    Pakket.base64NaarBytes(entry.wk));
  const aes = await crypto.subtle.importKey(
    "raw", aesRuw, { name: "AES-GCM" }, false, ["decrypt"]);
  const plain = JSON.parse(new TextDecoder().decode(
    await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: Pakket.base64NaarBytes(entry.iv) },
      aes, Pakket.base64NaarBytes(entry.ct))));
  assert.equal(plain.baan, "typ");
  assert.equal(plain.volg, 1);
  assert.equal(plain.opdracht, "eerste vraag");
  // Antwoorden in omgekeerde volgorde: banen wachten niet op elkaar.
  const ids = bus.wensen.map((w) => w.id);
  antwoord(ids[2], "antwoord B", 10);
  antwoord(ids[0], "antwoord typ", 60);
  antwoord(ids[1], "antwoord A", 120);
  const [r1, r2, r3] = await Promise.all([p1, p2, p3]);
  assert.deepEqual([r1.status, r1.tekst], ["klaar", "antwoord typ"]);
  assert.deepEqual([r2.status, r2.tekst], ["klaar", "antwoord A"]);
  assert.deepEqual([r3.status, r3.tekst], ["klaar", "antwoord B"]);
  // Ongetekend antwoord wordt genegeerd -> timeout, geen nep-klaar.
  const brug2 = Pakket.maakBrug({
    busUrl: "https://dummy.invalid/bus", fetchImpl,
    oaepKey: oaep.publicKey, pssKey: pss.publicKey,
    pollMs: 20, timeoutMs: 400 });
  const p4 = brug2.stuur("typ", "vervalste test");
  for (let i = 0; i < 100 && bus.wensen.length < 4; i++) {
    await new Promise((r) => setTimeout(r, 20));
  }
  bus.status.push({ id: bus.wensen[3].id, status: "klaar",
    tekst: "nep", at: Date.now(), sig: "AAAA" });
  const r4 = await p4;
  assert.equal(r4.status, "timeout");
  // Wissen rondt lopende verzoeken af als gewist.
  const p5 = brug2.stuur("typ", "wordt gewist");
  brug2.wis();
  assert.equal((await p5).status, "gewist");
  console.log("ok 7: meer bruggen parallel, versleuteld, getekend");
}


// 8. Verhaal splitsen: tekst + keuzes, Beide altijd erbij
{
  const d = Pakket.parseVerhaal(
    "Hoofdstuk tekst.\nKEUS: In je kutje\nKEUS: Blijf pijpen");
  assert.equal(d.verhaal, "Hoofdstuk tekst.");
  assert.deepEqual(d.keuzes, ["In je kutje", "Blijf pijpen", "Beide"]);
  const leeg = Pakket.parseVerhaal("Alleen tekst");
  assert.deepEqual(leeg.keuzes, ["Beide"]);
  console.log("ok 8: verhaal + keuzes, Beide altijd");
}

// 9. Code in de browser: hash controleert, gewikkelde sleutel
// opent alleen met de juiste code, verkeerde code faalt.
{
  const salt = new Uint8Array(16).fill(7);
  assert.equal(Pakket.normaliseerCode("  AbC "), "abc");
  const hash = await Pakket.codeHash("AbC", salt);
  assert.ok(Pakket.gelijkeBytes(
    hash, await Pakket.codeHash("abc", salt)));
  assert.ok(!Pakket.gelijkeBytes(
    hash, await Pakket.codeHash("abcd", salt)));
  const kek = await Pakket.codeSleutel("abc", salt);
  const sleutel = new Uint8Array(32).fill(9);
  const gewikkeld = await Pakket.wikkelSleutel(sleutel, kek);
  assert.deepEqual(
    await Pakket.ontwikkelSleutel(gewikkeld, kek), sleutel);
  const foutKek = await Pakket.codeSleutel("abcd", salt);
  await assert.rejects(
    Pakket.ontwikkelSleutel(gewikkeld, foutKek));
  console.log("ok 9: code-hash + gewikkelde sleutel, " +
    "verkeerde code faalt");
}
// 10. Koppeling via de app met dummy-sleutel en nep-bus:
// code bindt publieke sleutel, antwoord alleen versleuteld,
// verlopen/verkeerd/hergebruikt faalt.
{
  const { bevestig } = await import("../koppel-bevestig.mjs");
  let bus = { v: 1, wensen: [], status: [] };
  const nepFetch = async (url, opt) => {
    if (opt && opt.method === "POST") {
      bus = JSON.parse(opt.body);
      return { ok: true, json: async () => bus };
    }
    return { ok: true, json: async () => structuredClone(bus) };
  };
  const gemaakt = await Pakket.maakKoppelVerzoek();
  bus.koppeling = [gemaakt.verzoek];
  const dummy = new Uint8Array(32).fill(5);
  await assert.rejects(
    bevestig("AAAAA-AAAAA",
      { fetchImpl: nepFetch, sleutel: dummy.slice() }),
    /niet gevonden/);
  await bevestig(gemaakt.code,
    { fetchImpl: nepFetch, sleutel: dummy.slice() });
  assert.equal(bus.koppeling.length, 0);
  assert.equal(bus.koppelingAntwoord.length, 1);
  assert.ok(!JSON.stringify(bus).includes(
    Buffer.from(dummy).toString("base64")));
  const geopend = await Pakket.ontsleutelKoppeling(
    gemaakt.prive, bus.koppelingAntwoord[0].ct);
  assert.deepEqual(geopend, dummy);
  await assert.rejects(
    bevestig(gemaakt.code,
      { fetchImpl: nepFetch, sleutel: dummy.slice() }),
    /niet gevonden/);
  const oud = await Pakket.maakKoppelVerzoek(Date.now() - 600000);
  bus.koppeling = [oud.verzoek];
  await assert.rejects(
    bevestig(oud.code,
      { fetchImpl: nepFetch, sleutel: dummy.slice() }),
    /verlopen/);
  console.log("ok 10: koppeling dummy end-to-end, " +
    "verkeerd/verlopen/hergebruikt faalt");
}
console.log("Alle tests geslaagd.");
