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

console.log("Alle tests geslaagd.");
