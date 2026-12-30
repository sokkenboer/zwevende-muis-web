// Kernlogica van de web-kast: pakket ontsleutelen (AES-GCM),
// zip parsen en catalogusregels. Werkt in de browser (window.Pakket)
// en in node (module.exports) zodat test/test.mjs dit kan testen.
// Geen sleutel of code wordt hier ooit gelogd of opgeslagen.
(function (root) {
  "use strict";

  function base64NaarBytes(b64) {
    var schoon = String(b64).replace(/\s+/g, "");
    if (typeof Buffer !== "undefined") {
      return new Uint8Array(Buffer.from(schoon, "base64"));
    }
    var bin = atob(schoon);
    var uit = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) uit[i] = bin.charCodeAt(i);
    return uit;
  }

  function bytesNaarBase64(bytes) {
    if (typeof Buffer !== "undefined") {
      return Buffer.from(bytes).toString("base64");
    }
    var s = "";
    var stap = 0x8000;
    for (var i = 0; i < bytes.length; i += stap) {
      s += String.fromCharCode.apply(
        null, bytes.subarray(i, i + stap));
    }
    return btoa(s);
  }

  function subtle() {
    var c = root.crypto || (typeof crypto !== "undefined" ? crypto : null);
    if (!c || !c.subtle) throw new Error("WebCrypto niet beschikbaar");
    return c.subtle;
  }

  // sleutel: CryptoKey of Uint8Array van 32 bytes.
  async function alsCryptoKey(sleutel) {
    if (sleutel && typeof sleutel === "object" &&
        sleutel.type === "secret") {
      return sleutel;
    }
    return subtle().importKey(
      "raw", sleutel, { name: "AES-GCM" }, false,
      ["decrypt", "encrypt"]);
  }

  // Pakketindeling: nonce(12) | tag(16) | ciphertext.
  // WebCrypto wil ciphertext+tag aaneen, dus tag achteraan plakken.
  async function ontsleutelPakket(pakket, sleutel) {
    var bytes = pakket instanceof Uint8Array
      ? pakket : new Uint8Array(pakket);
    if (bytes.length < 12 + 16) throw new Error("pakket te kort");
    var nonce = bytes.subarray(0, 12);
    var tag = bytes.subarray(12, 28);
    var ct = bytes.subarray(28);
    var data = new Uint8Array(ct.length + tag.length);
    data.set(ct, 0);
    data.set(tag, ct.length);
    var key = await alsCryptoKey(sleutel);
    var klaar = await subtle().decrypt(
      { name: "AES-GCM", iv: nonce }, key, data);
    return new Uint8Array(klaar);
  }

  // Omgekeerd, voor eigen foto's: zelfde indeling nonce|tag|ciphertext.
  async function versleutelPakket(plain, sleutel) {
    var bytes = plain instanceof Uint8Array
      ? plain : new Uint8Array(plain);
    var nonce = new Uint8Array(12);
    (root.crypto || crypto).getRandomValues(nonce);
    var key = await alsCryptoKey(sleutel);
    var klaar = new Uint8Array(await subtle().encrypt(
      { name: "AES-GCM", iv: nonce }, key, bytes));
    var ct = klaar.subarray(0, klaar.length - 16);
    var tag = klaar.subarray(klaar.length - 16);
    var uit = new Uint8Array(12 + 16 + ct.length);
    uit.set(nonce, 0);
    uit.set(tag, 12);
    uit.set(ct, 28);
    return uit;
  }

  // --- Zip parsen via central directory (stored + deflate) ---

  function leesU16(b, o) { return b[o] | (b[o + 1] << 8); }
  function leesU32(b, o) {
    return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) |
      (b[o + 3] << 24)) >>> 0;
  }

  // Geeft Map basename -> {methode, data (nog ingepakt), grootte}.
  function parseZip(bytes) {
    var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    // End Of Central Directory zoeken (laatste 64KB + 22).
    var eocd = -1;
    var start = Math.max(0, b.length - 22 - 65536);
    for (var i = b.length - 22; i >= start; i--) {
      if (leesU32(b, i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error("zip: einde niet gevonden");
    var aantal = leesU16(b, eocd + 10);
    var cdStart = leesU32(b, eocd + 16);
    var entries = new Map();
    var p = cdStart;
    for (var n = 0; n < aantal; n++) {
      if (leesU32(b, p) !== 0x02014b50) {
        throw new Error("zip: central directory kapot");
      }
      var methode = leesU16(b, p + 10);
      var ingepakt = leesU32(b, p + 20);
      var grootte = leesU32(b, p + 24);
      var naamLen = leesU16(b, p + 28);
      var extraLen = leesU16(b, p + 30);
      var commentLen = leesU16(b, p + 32);
      var lokaal = leesU32(b, p + 42);
      var naamBytes = b.subarray(p + 46, p + 46 + naamLen);
      var naam = new TextDecoder("utf-8").decode(naamBytes);
      var basis = naam.split("/").pop();
      // Lokale header: naam/extra-lengte kunnen afwijken van centraal.
      if (leesU32(b, lokaal) !== 0x04034b50) {
        throw new Error("zip: lokale header kapot");
      }
      var lNaamLen = leesU16(b, lokaal + 26);
      var lExtraLen = leesU16(b, lokaal + 28);
      var dataStart = lokaal + 30 + lNaamLen + lExtraLen;
      if (basis) {
        entries.set(basis, {
          methode: methode,
          grootte: grootte,
          data: b.subarray(dataStart, dataStart + ingepakt)
        });
      }
      p += 46 + naamLen + extraLen + commentLen;
    }
    return entries;
  }

  async function pakUit(entry) {
    if (entry.methode === 0) return new Uint8Array(entry.data);
    if (entry.methode === 8) {
      if (typeof DecompressionStream === "undefined") {
        throw new Error("deflate niet ondersteund");
      }
      var stroom = new Blob([entry.data]).stream()
        .pipeThrough(new DecompressionStream("deflate-raw"));
      var buf = await new Response(stroom).arrayBuffer();
      return new Uint8Array(buf);
    }
    throw new Error("zip: methode " + entry.methode + " niet ondersteund");
  }

  // Ontsleutel + parseer een pakket. Geeft catalogus (array outfits
  // {slug,cat,naam,alleenFull,nieuw}) en entries (Map, nog ingepakt;
  // foto's pas uitpakken als ze getoond worden).
  async function leesPakket(pakketBytes, sleutel) {
    var zipBytes = await ontsleutelPakket(pakketBytes, sleutel);
    var entries = parseZip(zipBytes);
    var catEntry = entries.get("catalog.json");
    if (!catEntry) throw new Error("catalogus ontbreekt");
    var catBytes = await pakUit(catEntry);
    var catalogus = JSON.parse(new TextDecoder("utf-8").decode(catBytes));
    if (!Array.isArray(catalogus)) throw new Error("catalogus geen lijst");
    catalogus = catalogus.map(function (o) {
      return {
        slug: String(o.slug),
        cat: String(o.cat),
        naam: String(o.naam),
        alleenFull: !!o.alleenFull,
        nieuw: !!o.nieuw
      };
    });
    return { catalogus: catalogus, entries: entries };
  }

  function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  // Fotobestand bij een slug zoeken zonder vaste prefix aan te nemen:
  // "<iets>-<slug>.<ext>" of "<slug>.<ext>", hoofd-variant met
  // "-hoofd" voor de extensie. .webp heeft voorrang.
  function fotoEntry(entries, slug, hoofd) {
    var patroon = new RegExp(
      "(^|-)" + escapeRegex(slug) + (hoofd ? "-hoofd" : "") +
      "\\.([a-z0-9]+)$", "i");
    var beste = null;
    entries.forEach(function (entry, naam) {
      var m = patroon.exec(naam);
      if (!m) return;
      if (!hoofd && /-hoofd\.[a-z0-9]+$/i.test(naam)) return;
      if (!beste || m[2].toLowerCase() === "webp") {
        beste = { naam: naam, entry: entry };
      }
    });
    return beste;
  }

  async function fotoBytes(entries, slug, hoofd) {
    var gevonden = fotoEntry(entries, slug, hoofd);
    if (!gevonden) return null;
    return {
      naam: gevonden.naam,
      bytes: await pakUit(gevonden.entry)
    };
  }

  function mimeVanNaam(naam) {
    var ext = String(naam).split(".").pop().toLowerCase();
    var map = {
      webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg",
      png: "image/png", gif: "image/gif", avif: "image/avif"
    };
    return map[ext] || "application/octet-stream";
  }

  // --- Catalogusregels (zelfde als native) ---

  // weg/toegevoegd: Set van slugs (lokaal bewaard).
  // Nieuw dat nog niet is goedgekeurd staat alleen onder "nieuw".
  function zichtbaar(outfit, filterCat, weg, toegevoegd) {
    if (weg.has(outfit.slug)) return false;
    if (outfit.nieuw && !toegevoegd.has(outfit.slug)) {
      return filterCat === "nieuw";
    }
    return filterCat === null || filterCat === outfit.cat;
  }

  function filterReeks(outfits, filterCat, weg, toegevoegd) {
    return outfits.filter(function (u) {
      return zichtbaar(u, filterCat, weg, toegevoegd);
    });
  }

  function nieuwAantal(outfits, weg, toegevoegd) {
    return outfits.filter(function (u) {
      return u.nieuw && !weg.has(u.slug) && !toegevoegd.has(u.slug);
    }).length;
  }

  var api = {
    base64NaarBytes: base64NaarBytes,
    bytesNaarBase64: bytesNaarBase64,
    ontsleutelPakket: ontsleutelPakket,
    versleutelPakket: versleutelPakket,
    parseZip: parseZip,
    pakUit: pakUit,
    leesPakket: leesPakket,
    fotoEntry: fotoEntry,
    fotoBytes: fotoBytes,
    mimeVanNaam: mimeVanNaam,
    zichtbaar: zichtbaar,
    filterReeks: filterReeks,
    nieuwAantal: nieuwAantal
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.Pakket = api;
})(typeof window !== "undefined" ? window : globalThis);
