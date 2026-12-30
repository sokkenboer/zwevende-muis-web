# Web-kast (deel B)

Webkast v1.1, gepubliceerd 2026-12-30 (v1.0 eerder die dag). Wordt geopend vanuit de app (WebView)
nadat de code daar is gecontroleerd. Zonder brug toont de pagina
alleen de saaie zelftestuitslag.

## Bestanden

- `index.html` — schermen + stijl (donker, grote tikknoppen, versie
  zichtbaar, footer).
- `app.js` — pagina-logica. Bovenaan `CONFIG` met `versieId`,
  `basisId` (Drive-ids ingevuld) en `versie`.
- `pakket.js` — kern: AES-GCM ontsleutelen/versleutelen
  (nonce12|tag16|ciphertext), zip parsen (central directory, stored
  + deflate), catalogusregels. Werkt in browser en node.
- `test/test.mjs` — node-test met dummy pakket:
  `node test/test.mjs`.

## Brug (deel C bouwt dit in de APK)

Object `KastBrug` in de WebView:

- `KastBrug.sleutel()` → base64 van de 32-byte pakketsleutel. Alleen
  in geheugen; pagina importeert hem als niet-exporteerbare
  CryptoKey en wist de ruwe bytes. Nooit opslaan/loggen.
- `KastBrug.sluiten()` → terug naar blauw/saai. Pagina wist eerst
  blob-URLs, catalogus en sleutel uit het geheugen.
- `KastBrug.haalFotoOp(url, callbackId)` → Android downloadt en roept
  `window.kastFotoKlaar(callbackId, base64OfNull)` aan.
- `KastBrug.zoekWeb(tekst, callbackId)` → roept
  `window.kastZoekKlaar(callbackId, jsonStringOfNull)` aan, json is
  `[{titel, url, beeld}]`.

WebView heeft JavaScript + DOM storage (IndexedDB/localStorage)
nodig.

## Pakketten

- Bij openen: `versie.json` vers ophalen via
  `https://drive.usercontent.google.com/download?id=ID&export=download&confirm=t`.
  Vorm: `{"versie":N,"nieuw":aantal,"stukjes":[driveIds]}`.
  Offline valt de pagina terug op de laatst bekende stukjes-lijst.
- Basis + stukjes: alleen ophalen als het versleutelde pakket nog
  niet in IndexedDB (`kast`/`pakketten`) staat. Ontsleutelde foto's
  worden nooit persistent bewaard, alleen als blob-URL in geheugen.
- Pakket = zip met `catalog.json` (array
  `{slug,cat,naam,alleenFull,nieuw}`) en fotobestanden
  `<prefix>-<slug>.webp` plus optioneel `<prefix>-<slug>-hoofd.webp`.
  De pagina zoekt op slug-achtervoegsel, dus de prefix staat niet in
  de code. Later stukje wint bij dezelfde slug/bestandsnaam.
- Categorieën: badpak, bikini, dagelijks, handdoek, jurkjes,
  lingerie, nachtgoed, eigen. Nieuw dat nog niet is goedgekeurd
  staat alleen onder Nieuw (In de kast / Weg).

## Lokaal bewaard

- `localStorage`: alleen slugs — `kast-likes`, `kast-weg`,
  `kast-toegevoegd`, plus laatst bekende stukjes-ids.
- IndexedDB `eigen`: eigen/web-foto's, AES-GCM versleuteld met de
  pakketsleutel, categorie Eigen. Eerlijke status in de pagina:
  alleen op dit toestel (upload naar Drive niet bewezen).

## Aannames / nog te bewijzen op toestel

- Drive-downloadendpoint is vanuit de WebView met `fetch` te lezen
  (CORS). Lukt dat niet, dan moet ophalen ook via de brug.
- `versie.json` en stukjes staan als losse Drive-bestanden met de
  ids uit `CONFIG`/versie.json; delen/instellingen regelt deel A/C.

## v1.1: typen, verhaal, meer bruggen

- Roze toetsenbordknop links boven het hartje op het fotoscherm;
  tik opent typvenster met groot veld (toetsenbord open, inspreken
  via de microfoon in het Android-toetsenbord, geen aparte knop).
- Verhaal-knop in het kast-overzicht: verhaal + keuzes (altijd
  Beide, eigen antwoord kan) in vol venster met grote letters,
  X rechtsboven terug naar het kastscherm. Af en toe een gelikte
  foto, alleen uit de kast.
- Meer bruggen (`Pakket.maakBrug` in pakket.js): parallelle banen
  (typ / verhaal / voorladen-1..n) met eigen verzoek-id en
  volgnummer over het bestaande versleutelde kanaal (AES-GCM +
  RSA-OAEP, status alleen met RSA-PSS-handtekening). Schrijven
  naar de bus is geserialiseerd (één kanaal, geen overschrijven),
  pollen per baan parallel (1s), timeout 75s, eerlijke
  Momentje-status. Voorladen vraagt keuzevervolgen aan tijdens
  het lezen. Sluiten wist tekst/antwoord/verhaal en stopt banen.
- Grens: de controle aan Muse-kant blijft elke 5s en het
  antwoord duurt 15-40s; meer banen voorkomen blokkeren, ze maken
  één antwoord niet sneller. Geen APK-wijziging nodig.
