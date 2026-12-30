// Web-kast. Wordt alleen geopend vanuit de app, na codecontrole
// daar. De pakketsleutel komt via de brug (KastBrug.sleutel) en
// staat nooit in deze code, wordt nooit opgeslagen of gelogd.
// Zonder brug (gewone browser) toont deze pagina alleen de saaie
// zelftestuitslag: geen kast en geen codeveld.
"use strict";

const CONFIG = { versieId: "1vSalTFLK2rS7YR_XFg7MPZ_88tNaoweA", basisId: "1aWZv-dLfvEQozF-HFlTWhoU6EEQibk1D", versie: "v1.1" };

// Brug naar Muse: zelfde bus + publieke sleutel als WensDelen in de
// app (publiek mag in code). Tekst gaat alleen versleuteld weg;
// antwoorden tellen alleen met geldige handtekening.
const BRUG = {
  busUrl: "https://api.npoint.io/97a26894ec2d51bf5d4a",
  pubN: "10Mog5iIXUSUVlUIgKnwCMwT1NM8ybPPNdZc9VjQ4XOXe_65N8wf2v8kus9wYE8_eDmWF0XHDCN-ZcJ2BedwN-iG0iqbsx4R5mZfi_pUiezLEVaBf7N-SJmSj362T_xDnoQvyK6X_6rhdKa9nwXRHSBWRlsMkCTYZjCnotpcXr7952lkpzz9eXevmBJ5jnKTP15LiTTxROOIi7QBIYHMuD3h39xgJjdK2t4KyV--ffSGlpL2P8ddMTTwjtPdjuXipbHXZhdYf02g4rGwSGNhq8k67Jh5vpMeLfY8YZ-3j6TuYUIbz2Muneov3gNQI5D0hKJv7bBsCHz-2oa4Pne9lQ",
  pubE: "AQAB"
};
let brugBanen = null;
function krijgBrug() {
  if (!brugBanen) brugBanen = Pakket.maakBrug(BRUG);
  return brugBanen;
}

const CATEGORIEEN = [
  ["badpak", "Badpak"],
  ["bikini", "Bikini"],
  ["dagelijks", "Dagelijks"],
  ["handdoek", "Handdoek"],
  ["jurkjes", "Jurkjes"],
  ["lingerie", "Lingerie"],
  ["nachtgoed", "Nachtgoed"],
  ["eigen", "Eigen"]
];

const $ = (id) => document.getElementById(id);
const brug = (typeof window !== "undefined" && window.KastBrug &&
  typeof window.KastBrug.sleutel === "function") ? window.KastBrug : null;

let cryptoKey = null;      // alleen in geheugen
let outfits = [];          // catalogus + eigen
let entries = new Map();   // zip-entries uit basis + stukjes (ingepakt)
let eigenData = new Map(); // slug -> {data:ArrayBuffer versleuteld, mime}
let filterCat = null;
let reeks = [];
let index = 0;
let hoofd = false;
let speelt = false;
let speelTimer = null;
let huidigeBlobUrl = null;
let voorbeeldBlobUrl = null;
let voorbeeldFoto = null;  // {bytes, mime, titel} van web, nog niet bewaard
let zoom = 1, panX = 0, panY = 0;

function toonScherm(id) {
  document.querySelectorAll(".scherm").forEach((s) =>
    s.classList.toggle("actief", s.id === id));
}

function leesSet(sleutel) {
  try {
    return new Set(JSON.parse(localStorage.getItem(sleutel) || "[]"));
  } catch (e) { return new Set(); }
}
function bewaarSet(sleutel, set) {
  try { localStorage.setItem(sleutel, JSON.stringify([...set])); }
  catch (e) { /* opslag vol/uit: likes blijven dan alleen deze sessie */ }
}
let likes = leesSet("kast-likes");
let wegSet = leesSet("kast-weg");
let toegevoegdSet = leesSet("kast-toegevoegd");

// --- IndexedDB: versleutelde pakketten + versleutelde eigen foto's.
// Ontsleutelde foto's worden nooit persistent bewaard. ---
function idbOpen() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("kast", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("pakketten");
      req.result.createObjectStore("eigen");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbDoe(store, modus, actie) {
  const db = await idbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, modus);
    const req = actie(tx.objectStore(store));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}
const idbLees = (store, sleutel) =>
  idbDoe(store, "readonly", (s) => s.get(sleutel));
const idbSchrijf = (store, sleutel, waarde) =>
  idbDoe(store, "readwrite", (s) => s.put(waarde, sleutel));
const idbAlleSleutels = (store) =>
  idbDoe(store, "readonly", (s) => s.getAllKeys());
const idbVerwijder = (store, sleutel) =>
  idbDoe(store, "readwrite", (s) => s.delete(sleutel));

// --- Brug-callbacks (deel C roept deze window-functies aan) ---
const wachtenden = new Map();
let callbackTeller = 0;
function brugAanroep(start) {
  return new Promise((resolve) => {
    const id = "cb" + (++callbackTeller);
    const timer = setTimeout(() => {
      wachtenden.delete(id);
      resolve(null);
    }, 60000);
    wachtenden.set(id, (waarde) => {
      clearTimeout(timer);
      resolve(waarde);
    });
    try { start(id); } catch (e) {
      clearTimeout(timer);
      wachtenden.delete(id);
      resolve(null);
    }
  });
}
window.kastFotoKlaar = function (callbackId, base64OfNull) {
  const w = wachtenden.get(callbackId);
  if (w) { wachtenden.delete(callbackId); w(base64OfNull); }
};
window.kastZoekKlaar = function (callbackId, jsonOfNull) {
  const w = wachtenden.get(callbackId);
  if (w) { wachtenden.delete(callbackId); w(jsonOfNull); }
};

// --- Saaie zelftest (zonder brug) ---
function toonZelftest() {
  toonScherm("zelftest");
  const delen = [
    "netwerk " + (navigator.onLine ? "aan" : "uit"),
    "opslag " + (typeof indexedDB !== "undefined" ? "ok" : "uit"),
    "versie " + CONFIG.versie
  ];
  $("zelftest-uitslag").textContent =
    "Zelftest klaar · " + delen.join(" · ");
}
$("zelftest-terug").addEventListener("click", () => {
  if (brug && typeof brug.sluiten === "function") brug.sluiten();
});

// --- Pakketten ophalen (Drive) met cache in IndexedDB ---
function driveUrl(id) {
  return "https://drive.usercontent.google.com/download?id=" +
    encodeURIComponent(id) + "&export=download&confirm=t";
}

async function haalPakket(id) {
  const bewaard = await idbLees("pakketten", id).catch(() => null);
  if (bewaard) return new Uint8Array(bewaard);
  const antwoord = await fetch(driveUrl(id));
  if (!antwoord.ok) throw new Error("ophalen mislukt (" + antwoord.status + ")");
  const buf = await antwoord.arrayBuffer();
  // Versleuteld pakket bewaren mag; ontsleuteld nooit.
  await idbSchrijf("pakketten", id, buf).catch(() => {});
  return new Uint8Array(buf);
}

async function haalVersieInfo() {
  // versie.json altijd vers ophalen; lukt dat niet (offline), dan
  // de laatst bekende stukjes uit lokale opslag gebruiken.
  try {
    const antwoord = await fetch(driveUrl(CONFIG.versieId),
      { cache: "no-store" });
    if (!antwoord.ok) throw new Error("versie ophalen mislukt");
    const info = await antwoord.json();
    const stukjes = Array.isArray(info.stukjes) ? info.stukjes : [];
    try {
      localStorage.setItem("kast-stukjes", JSON.stringify(stukjes));
    } catch (e) { /* niet erg */ }
    return stukjes;
  } catch (e) {
    try {
      return JSON.parse(localStorage.getItem("kast-stukjes") || "[]");
    } catch (e2) { return []; }
  }
}

function bezig(titel, tekst, metKnoppen) {
  toonScherm("bezig");
  $("bezig-titel").textContent = titel;
  $("bezig-tekst").textContent = tekst || "";
  $("bezig-knop").hidden = !metKnoppen;
  $("bezig-sluit").hidden = !metKnoppen;
}
$("bezig-knop").addEventListener("click", () => startKast());
$("bezig-sluit").addEventListener("click", () => sluiten());

async function startKast() {
  bezig("Bezig…", "Kast openen");
  try {
    if (!cryptoKey) {
      const b64 = brug.sleutel();
      if (!b64) throw new Error("geen sleutel");
      const sleutelBytes = Pakket.base64NaarBytes(b64);
      if (sleutelBytes.length !== 32) throw new Error("sleutel klopt niet");
      cryptoKey = await crypto.subtle.importKey(
        "raw", sleutelBytes, { name: "AES-GCM" }, false,
        ["decrypt", "encrypt"]);
      sleutelBytes.fill(0);
    }
    const stukjes = await haalVersieInfo();
    const ids = [CONFIG.basisId, ...stukjes];
    const perSlug = new Map();
    entries = new Map();
    for (let i = 0; i < ids.length; i++) {
      bezig("Bezig…", "Deel " + (i + 1) + " van " + ids.length + " laden");
      const pakketBytes = await haalPakket(ids[i]);
      const gelezen = await Pakket.leesPakket(pakketBytes, cryptoKey);
      // Later stukje wint bij dezelfde slug/bestandsnaam.
      for (const u of gelezen.catalogus) perSlug.set(u.slug, u);
      gelezen.entries.forEach((entry, naam) => entries.set(naam, entry));
    }
    outfits = [...perSlug.values()];
    await laadEigen();
    toonKastOverzicht();
  } catch (e) {
    // Fout na juiste code: eerlijke melding, geen saaie zelftest.
    bezig("Openen lukte niet",
      "Controleer de verbinding en probeer opnieuw.", true);
  }
}

async function laadEigen() {
  eigenData = new Map();
  outfits = outfits.filter((u) => u.cat !== "eigen");
  let slugs = [];
  try { slugs = await idbAlleSleutels("eigen"); } catch (e) { slugs = []; }
  for (const slug of slugs) {
    const record = await idbLees("eigen", slug).catch(() => null);
    if (!record) continue;
    eigenData.set(slug, record);
    outfits.push({
      slug: slug, cat: "eigen", naam: record.naam || "Eigen foto",
      alleenFull: true, nieuw: false
    });
  }
}

// --- Kast-overzicht ---
function catNaam(id) {
  if (id === null) return "Alles door elkaar";
  if (id === "nieuw") return "Nieuw";
  const gevonden = CATEGORIEEN.find(([c]) => c === id);
  return gevonden ? gevonden[1] : "Kast";
}

function toonKastOverzicht(statusTekst) {
  stopSpeel();
  toonScherm("kast");
  $("kast-status").textContent = statusTekst || "";
  const lijst = $("kast-lijst");
  lijst.innerHTML = "";
  const maakKnop = (tekst, aantal, klasse, actie) => {
    const b = document.createElement("button");
    if (klasse) b.className = klasse;
    const links = document.createElement("span");
    links.textContent = tekst;
    b.appendChild(links);
    if (aantal !== null && aantal !== undefined) {
      const pil = document.createElement("span");
      pil.className = "aantal";
      pil.textContent = aantal;
      b.appendChild(pil);
    }
    b.addEventListener("click", actie);
    lijst.appendChild(b);
    return b;
  };

  const nieuw = Pakket.nieuwAantal(outfits, wegSet, toegevoegdSet);
  if (nieuw > 0) {
    maakKnop("Nieuw", nieuw, "knop-groen", () => openReeks("nieuw"));
  }
  maakKnop("Verhaal", null, "knop-roze", () => openVerhaal());
  maakKnop("Alles door elkaar",
    Pakket.filterReeks(outfits, null, wegSet, toegevoegdSet).length,
    "knop-roze", () => openReeks(null));
  for (const [cat, naam] of CATEGORIEEN) {
    const aantal =
      Pakket.filterReeks(outfits, cat, wegSet, toegevoegdSet).length;
    maakKnop(naam, aantal, "knop-roze", () => openReeks(cat));
  }
  maakKnop("Eigen foto toevoegen", null, "", () => {
    $("eigen-bestand").click();
  });
  maakKnop("Web zoeken", null, "", () => {
    toonScherm("zoek");
    $("zoek-status").textContent = "";
  });
}
$("kast-sluit").addEventListener("click", () => sluiten());

// --- Foto-scherm ---
function openReeks(cat) {
  filterCat = cat;
  index = 0;
  hoofd = false;
  bouwReeks();
  if (reeks.length === 0) {
    toonKastOverzicht(catNaam(cat) + " is leeg.");
    return;
  }
  toonScherm("foto");
  toonFoto();
}

function bouwReeks() {
  reeks = Pakket.filterReeks(outfits, filterCat, wegSet, toegevoegdSet);
  if (index >= reeks.length) index = Math.max(0, reeks.length - 1);
}

function heeftHoofd(u) {
  return !u.alleenFull && !!Pakket.fotoEntry(entries, u.slug, true);
}

function stap(richting) {
  if (reeks.length === 0) return;
  const u = reeks[index];
  if (richting > 0 && !hoofd && heeftHoofd(u)) {
    hoofd = true;
  } else if (richting < 0 && hoofd) {
    hoofd = false;
  } else {
    index = (index + richting + reeks.length) % reeks.length;
    hoofd = richting < 0 && heeftHoofd(reeks[index]);
  }
  zoom = 1; panX = 0; panY = 0;
  toonFoto();
}

async function fotoBlobUrl(u) {
  if (u.cat === "eigen") {
    const record = eigenData.get(u.slug);
    if (!record) return null;
    const bytes = await Pakket.ontsleutelPakket(
      new Uint8Array(record.data), cryptoKey);
    return URL.createObjectURL(
      new Blob([bytes], { type: record.mime || "image/jpeg" }));
  }
  let gevonden = await Pakket.fotoBytes(entries, u.slug, hoofd);
  if (!gevonden && hoofd) {
    gevonden = await Pakket.fotoBytes(entries, u.slug, false);
  }
  if (!gevonden) return null;
  return URL.createObjectURL(new Blob([gevonden.bytes],
    { type: Pakket.mimeVanNaam(gevonden.naam) }));
}

let toonTeller = 0;
async function toonFoto() {
  const mijnBeurt = ++toonTeller;
  if (reeks.length === 0) {
    toonKastOverzicht("Leeg.");
    return;
  }
  const u = reeks[index];
  pasZoomToe();
  $("foto-kast").textContent = catNaam(filterCat);
  $("foto-titel").textContent =
    u.naam + "  ·  " + (index + 1) + "/" + reeks.length;
  const isNieuw = u.nieuw && !toegevoegdSet.has(u.slug) &&
    !wegSet.has(u.slug);
  $("onder-nieuw").hidden = !isNieuw;
  $("onder-normaal").hidden = isNieuw;
  $("foto-hart").textContent = likes.has(u.slug) ? "🩷" : "🤍";
  let url = null;
  try { url = await fotoBlobUrl(u); } catch (e) { url = null; }
  if (mijnBeurt !== toonTeller) {
    if (url) URL.revokeObjectURL(url);
    return;
  }
  if (huidigeBlobUrl) URL.revokeObjectURL(huidigeBlobUrl);
  huidigeBlobUrl = url;
  $("beeld").src = url || "";
  if (!url) $("foto-titel").textContent = u.naam + " (foto ontbreekt)";
}

$("foto-kast").addEventListener("click", () => toonKastOverzicht());
$("foto-sluit").addEventListener("click", () => sluiten());

$("foto-hart").addEventListener("click", () => {
  if (reeks.length === 0) return;
  const slug = reeks[index].slug;
  if (likes.has(slug)) likes.delete(slug); else likes.add(slug);
  bewaarSet("kast-likes", likes);
  toonFoto();
});

$("nieuw-in-kast").addEventListener("click", () => {
  if (reeks.length === 0) return;
  toegevoegdSet.add(reeks[index].slug);
  bewaarSet("kast-toegevoegd", toegevoegdSet);
  hoofd = false;
  bouwReeks();
  if (reeks.length === 0) toonKastOverzicht("Nieuw is leeg.");
  else toonFoto();
});

function vraagWeg() {
  if (reeks.length === 0) return;
  const u = reeks[index];
  if (!window.confirm("Deze foto weg?")) return;
  wegSet.add(u.slug);
  bewaarSet("kast-weg", wegSet);
  if (u.cat === "eigen") {
    // Eigen foto echt verwijderen van dit toestel.
    eigenData.delete(u.slug);
    outfits = outfits.filter((o) => o.slug !== u.slug);
    idbVerwijder("eigen", u.slug).catch(() => {});
  }
  hoofd = false;
  bouwReeks();
  if (reeks.length === 0) toonKastOverzicht("Leeg.");
  else toonFoto();
}
$("foto-weg").addEventListener("click", vraagWeg);
$("nieuw-weg").addEventListener("click", vraagWeg);

// Slideshow
function stopSpeel() {
  speelt = false;
  if (speelTimer) { clearInterval(speelTimer); speelTimer = null; }
  $("foto-speel").textContent = "▶";
}
$("foto-speel").addEventListener("click", () => {
  if (speelt) { stopSpeel(); return; }
  speelt = true;
  $("foto-speel").textContent = "⏸";
  speelTimer = setInterval(() => stap(1), 4000);
});

// Knijpen (pinch zoom/pan), vegen en tikken links/rechts bladeren.
function pasZoomToe() {
  if (zoom <= 1) { zoom = 1; panX = 0; panY = 0; }
  $("beeld").style.transform =
    "translate(" + panX + "px," + panY + "px) scale(" + zoom + ")";
}
(function gebaren() {
  const vlak = $("beeld-vlak");
  const pointers = new Map();
  let startX = 0, startY = 0, verschoof = false;
  let knijpAfstand = 0, knijpZoom = 1, laatsteTik = 0;

  vlak.addEventListener("pointerdown", (ev) => {
    vlak.setPointerCapture(ev.pointerId);
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pointers.size === 1) {
      startX = ev.clientX; startY = ev.clientY; verschoof = false;
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      knijpAfstand = Math.hypot(a.x - b.x, a.y - b.y);
      knijpZoom = zoom;
      verschoof = true;
    }
  });
  vlak.addEventListener("pointermove", (ev) => {
    if (!pointers.has(ev.pointerId)) return;
    const vorige = pointers.get(ev.pointerId);
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const afstand = Math.hypot(a.x - b.x, a.y - b.y);
      if (knijpAfstand > 0) {
        zoom = Math.max(1, Math.min(4, knijpZoom * afstand / knijpAfstand));
        pasZoomToe();
      }
      return;
    }
    if (Math.abs(ev.clientX - startX) > 24 ||
        Math.abs(ev.clientY - startY) > 24) {
      verschoof = true;
      if (zoom > 1) {
        panX += ev.clientX - vorige.x;
        panY += ev.clientY - vorige.y;
        pasZoomToe();
      }
    }
  });
  const los = (ev) => {
    const wasEen = pointers.size === 1;
    pointers.delete(ev.pointerId);
    if (!wasEen) return;
    const dx = ev.clientX - startX;
    if (zoom <= 1 && verschoof && Math.abs(dx) > 60) {
      stap(dx < 0 ? 1 : -1);
    } else if (!verschoof) {
      const nu = Date.now();
      if (nu - laatsteTik < 350 && zoom > 1) {
        zoom = 1; panX = 0; panY = 0; pasZoomToe();
        laatsteTik = 0;
        return;
      }
      laatsteTik = nu;
      if (zoom <= 1) {
        stap(ev.clientX > window.innerWidth / 2 ? 1 : -1);
      }
    }
  };
  vlak.addEventListener("pointerup", los);
  vlak.addEventListener("pointercancel", (ev) => {
    pointers.delete(ev.pointerId);
  });
})();

// --- Eigen foto toevoegen (versleuteld, alleen op dit toestel) ---
async function bewaarEigen(bytes, mime, naam) {
  const versleuteld = await Pakket.versleutelPakket(bytes, cryptoKey);
  const slug = "eigen-" + Date.now().toString(36) + "-" +
    Math.floor(Math.random() * 1e6).toString(36);
  const record = {
    data: versleuteld.buffer, mime: mime, naam: naam || "Eigen foto"
  };
  await idbSchrijf("eigen", slug, record);
  eigenData.set(slug, record);
  outfits.push({
    slug: slug, cat: "eigen", naam: record.naam,
    alleenFull: true, nieuw: false
  });
  return slug;
}

$("eigen-bestand").addEventListener("change", async (ev) => {
  const bestand = ev.target.files && ev.target.files[0];
  ev.target.value = "";
  if (!bestand) return;
  try {
    const bytes = new Uint8Array(await bestand.arrayBuffer());
    const naam = bestand.name.replace(/\.[^.]+$/, "") || "Eigen foto";
    await bewaarEigen(bytes, bestand.type || "image/jpeg", naam);
    toonKastOverzicht(
      "Toegevoegd bij Eigen. Alleen op dit toestel bewaard.");
  } catch (e) {
    toonKastOverzicht("Toevoegen lukte niet, probeer opnieuw.");
  }
});

// --- Web zoeken via de brug ---
$("zoek-terug").addEventListener("click", () => toonKastOverzicht());

async function zoekWeb() {
  const tekst = $("zoek-tekst").value.trim();
  if (!tekst) return;
  if (!brug || typeof brug.zoekWeb !== "function") {
    $("zoek-status").textContent = "Zoeken kan hier niet.";
    return;
  }
  $("zoek-status").textContent = "Bezig met zoeken…";
  $("zoek-resultaten").innerHTML = "";
  const json = await brugAanroep((id) => brug.zoekWeb(tekst, id));
  let resultaten = null;
  try { resultaten = json ? JSON.parse(json) : null; } catch (e) { }
  // Brug levert {gelukt,tekst,bron,bronUrl}; toon tekst + bronknop.
  if (resultaten && !Array.isArray(resultaten)) {
    if (!resultaten.gelukt) {
      $("zoek-status").textContent = "Niets gevonden, probeer andere woorden.";
      return;
    }
    $("zoek-status").textContent = resultaten.tekst || "Gevonden";
    const vlak2 = $("zoek-resultaten");
    if (resultaten.bronUrl) {
      const b2 = document.createElement("button");
      b2.className = "treffer";
      const label2 = document.createElement("span");
      label2.textContent = "Foto van bron ophalen" +
        (resultaten.bron ? " (" + resultaten.bron + ")" : "");
      b2.appendChild(label2);
      const bronUrl = resultaten.bronUrl;
      b2.addEventListener("click", () =>
        openWebFoto({ url: bronUrl, titel: "Webfoto" }));
      vlak2.appendChild(b2);
    }
    return;
  }
  if (!Array.isArray(resultaten) || resultaten.length === 0) {
    $("zoek-status").textContent = "Niets gevonden, probeer andere woorden.";
    return;
  }
  $("zoek-status").textContent = resultaten.length + " gevonden";
  const vlak = $("zoek-resultaten");
  for (const treffer of resultaten) {
    const b = document.createElement("button");
    b.className = "treffer";
    const img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    if (treffer.beeld) img.src = treffer.beeld;
    const label = document.createElement("span");
    label.textContent = treffer.titel || "Foto";
    b.appendChild(img);
    b.appendChild(label);
    b.addEventListener("click", () => openWebFoto(treffer));
    vlak.appendChild(b);
  }
}
$("zoek-knop").addEventListener("click", zoekWeb);
$("zoek-tekst").addEventListener("keydown", (ev) => {
  if (ev.key === "Enter") zoekWeb();
});

async function openWebFoto(treffer) {
  if (!brug || typeof brug.haalFotoOp !== "function") {
    $("zoek-status").textContent = "Foto ophalen kan hier niet.";
    return;
  }
  $("zoek-status").textContent = "Foto ophalen…";
  const doel = treffer.beeld || treffer.url;
  const b64 = await brugAanroep((id) => brug.haalFotoOp(doel, id));
  if (!b64) {
    $("zoek-status").textContent = "Foto ophalen lukte niet.";
    return;
  }
  const bytes = Pakket.base64NaarBytes(b64);
  const mime = Pakket.mimeVanNaam(doel || "");
  voorbeeldFoto = {
    bytes: bytes,
    mime: mime === "application/octet-stream" ? "image/jpeg" : mime,
    titel: treffer.titel || "Webfoto"
  };
  if (voorbeeldBlobUrl) URL.revokeObjectURL(voorbeeldBlobUrl);
  voorbeeldBlobUrl = URL.createObjectURL(
    new Blob([bytes], { type: voorbeeldFoto.mime }));
  $("voorbeeld-beeld").src = voorbeeldBlobUrl;
  $("voorbeeld-titel").textContent = voorbeeldFoto.titel;
  $("voorbeeld-status").textContent = "";
  toonScherm("voorbeeld");
}

function wisVoorbeeld() {
  voorbeeldFoto = null;
  if (voorbeeldBlobUrl) URL.revokeObjectURL(voorbeeldBlobUrl);
  voorbeeldBlobUrl = null;
  $("voorbeeld-beeld").src = "";
}
$("voorbeeld-weg").addEventListener("click", () => {
  wisVoorbeeld();
  toonScherm("zoek");
});
$("voorbeeld-in-kast").addEventListener("click", async () => {
  if (!voorbeeldFoto) return;
  try {
    await bewaarEigen(voorbeeldFoto.bytes, voorbeeldFoto.mime,
      voorbeeldFoto.titel);
    wisVoorbeeld();
    toonKastOverzicht(
      "Toegevoegd bij Eigen. Alleen op dit toestel bewaard.");
  } catch (e) {
    $("voorbeeld-status").textContent =
      "Bewaren lukte niet, probeer opnieuw.";
  }
});

// --- Typen via de brug (roze toetsenbord links boven het hartje) ---
// Geen aparte microfoonknop: inspreken kan via de microfoon in het
// Android-toetsenbord zelf zodra het typvenster open is.
let typBeurt = 0;
function openTypen() {
  stopSpeel();
  toonScherm("typ");
  // Meteen focussen in de tik, zodat het toetsenbord openkomt.
  $("typ-tekst").focus();
}
$("foto-toetsenbord").addEventListener("click", openTypen);
$("typ-terug").addEventListener("click", () => {
  $("typ-tekst").blur();
  toonScherm("foto");
});
$("typ-sluit").addEventListener("click", () => sluiten());
$("typ-verzend").addEventListener("click", async () => {
  const tekst = $("typ-tekst").value.trim();
  if (!tekst) {
    $("typ-status").textContent = "Typ eerst iets.";
    $("typ-tekst").focus();
    return;
  }
  const mijnBeurt = ++typBeurt;
  $("typ-status").textContent = "Momentje…";
  const uit = await krijgBrug().stuur("typ", tekst, {
    aan: "Fleur",
    onStatus: (t) => {
      if (mijnBeurt === typBeurt) $("typ-status").textContent = t;
    }
  });
  if (mijnBeurt !== typBeurt) return; // gesloten of nieuwere vraag
  if (uit.status === "klaar") {
    $("typ-status").textContent = "";
  verhaalBeurt++;
  verhaalStand = null;
  if (verhaalBlobUrl) URL.revokeObjectURL(verhaalBlobUrl);
  verhaalBlobUrl = null;
  $("verhaal-tekst").textContent = "";
  $("verhaal-keuzes").innerHTML = "";
  $("verhaal-eigen-tekst").value = "";
    $("typ-antwoord").textContent = uit.tekst;
    $("typ-tekst").value = "";
  } else if (uit.status !== "gewist") {
    $("typ-status").textContent = uit.tekst ||
      "Nog geen antwoord. Probeer het zo opnieuw.";
  }
});

// --- Verhaal + keuzes in vol venster, X rechtsboven terug naar kast ---
// Hoofdstukken komen via de brug; tijdens het lezen laden de
// voorladen-banen alvast elk keuzevervolg, zodat tikken meteen
// verdergaat. Af en toe een foto die Robert gelikt heeft, alleen
// uit de kast zelf. Eigen antwoord wint altijd.
let verhaalStand = null; // {tekst, keuzes, voorgeladen, hoofdstuk}
let verhaalBeurt = 0;
let verhaalBlobUrl = null;
const VERHAAL_INSTRUCTIE =
  "Interactief verhaal in de kast. Schrijf het volgende hoofdstuk " +
  "in lopende tekst, lang en warm, en eindig met 3 of 4 regels " +
  "KEUS: <keuze>, altijd met KEUS: Beide erbij. Alleen verhaal " +
  "en keuzes, geen uitleg eromheen.";

async function toonVerhaalFoto(hoofdstuk) {
  const beeld = $("verhaal-beeld");
  if (verhaalBlobUrl) URL.revokeObjectURL(verhaalBlobUrl);
  verhaalBlobUrl = null;
  beeld.style.display = "none";
  beeld.src = "";
  // Af en toe: hoofdstuk 1 en daarna elke derde, alleen gelikt.
  if (hoofdstuk % 3 !== 1) return;
  const gelikt = outfits.filter((u) => likes.has(u.slug));
  if (!gelikt.length) return;
  const u = gelikt[(hoofdstuk - 1) / 3 % gelikt.length | 0];
  try {
    verhaalBlobUrl = await fotoBlobUrl(u);
  } catch (e) { verhaalBlobUrl = null; }
  if (verhaalBlobUrl) {
    beeld.src = verhaalBlobUrl;
    beeld.style.display = "block";
  }
}

function toonVerhaal(stand) {
  $("verhaal-tekst").textContent = stand.tekst;
  $("verhaal-status").textContent = "";
  const vlak = $("verhaal-keuzes");
  vlak.innerHTML = "";
  for (const keuze of stand.keuzes) {
    const b = document.createElement("button");
    b.className = "knop-roze";
    b.textContent = keuze;
    b.addEventListener("click", () => kiesVerhaal(keuze));
    vlak.appendChild(b);
  }
  toonVerhaalFoto(stand.hoofdstuk);
  // Voorladen tijdens het lezen: elke keuze een eigen baan.
  stand.voorgeladen = krijgBrug().voorladen(
    stand.keuzes,
    VERHAAL_INSTRUCTIE + "\nVerhaal tot nu toe:\n" + stand.tekst,
    { aan: "Fleur" });
}

async function vraagHoofdstuk(belofteOfTekst) {
  const mijnBeurt = ++verhaalBeurt;
  $("verhaal-status").textContent = "Momentje…";
  $("verhaal-keuzes").innerHTML = "";
  const uit = typeof belofteOfTekst === "string"
    ? await krijgBrug().stuur("verhaal", belofteOfTekst,
        { aan: "Fleur",
          onStatus: (t) => {
            if (mijnBeurt === verhaalBeurt) {
              $("verhaal-status").textContent = t;
            }
          } })
    : await belofteOfTekst;
  if (mijnBeurt !== verhaalBeurt) return;
  if (uit.status === "klaar") {
    const deel = Pakket.parseVerhaal(uit.tekst);
    verhaalStand = {
      tekst: deel.verhaal, keuzes: deel.keuzes,
      hoofdstuk: (verhaalStand ? verhaalStand.hoofdstuk : 0) + 1,
      voorgeladen: []
    };
    toonVerhaal(verhaalStand);
  } else if (uit.status !== "gewist") {
    $("verhaal-status").textContent = uit.tekst ||
      "Nog geen antwoord. Probeer het zo opnieuw.";
    if (verhaalStand) toonVerhaal(verhaalStand);
  }
}

function kiesVerhaal(keuze) {
  const voor = verhaalStand && verhaalStand.voorgeladen
    .find((v) => v.keuze === keuze);
  if (voor) { vraagHoofdstuk(voor.belofte); return; }
  vraagHoofdstuk(VERHAAL_INSTRUCTIE +
    "\nVerhaal tot nu toe:\n" +
    (verhaalStand ? verhaalStand.tekst : "") +
    "\nKeuze: " + keuze);
}

function openVerhaal() {
  stopSpeel();
  toonScherm("verhaal");
  if (verhaalStand) { toonVerhaal(verhaalStand); return; }
  $("verhaal-tekst").textContent = "";
  vraagHoofdstuk(VERHAAL_INSTRUCTIE +
    "\nBegin een nieuw verhaal.");
}
// X rechtsboven: terug naar het scherm met de kast, niet sluiten.
$("verhaal-x").addEventListener("click", () => {
  verhaalBeurt++;
  toonKastOverzicht();
});
$("verhaal-eigen-knop").addEventListener("click", () => {
  const eigen = $("verhaal-eigen-tekst").value.trim();
  if (!eigen) return;
  $("verhaal-eigen-tekst").value = "";
  kiesVerhaal(eigen);
});

// --- Sluiten: geheugen/blob-URLs wissen en terug via de brug ---
function sluiten() {
  stopSpeel();
  typBeurt++;
  if (brugBanen) brugBanen.wis();
  $("typ-tekst").value = "";
  $("typ-antwoord").textContent = "";
  $("typ-status").textContent = "";
  verhaalBeurt++;
  verhaalStand = null;
  if (verhaalBlobUrl) URL.revokeObjectURL(verhaalBlobUrl);
  verhaalBlobUrl = null;
  $("verhaal-tekst").textContent = "";
  $("verhaal-keuzes").innerHTML = "";
  $("verhaal-eigen-tekst").value = "";
  wisVoorbeeld();
  if (huidigeBlobUrl) URL.revokeObjectURL(huidigeBlobUrl);
  huidigeBlobUrl = null;
  $("beeld").src = "";
  outfits = [];
  entries = new Map();
  eigenData = new Map();
  reeks = [];
  cryptoKey = null;
  toonZelftest();
  if (brug && typeof brug.sluiten === "function") {
    try { brug.sluiten(); } catch (e) { /* zelftest blijft staan */ }
  }
}

// --- Start ---
document.querySelectorAll(".versie-tekst").forEach((el) => {
  el.textContent = CONFIG.versie;
});
if (brug) {
  startKast();
} else {
  toonZelftest();
}
