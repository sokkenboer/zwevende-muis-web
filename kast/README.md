# Hele RR webapp (kast)

RR web v1.6 (2026-12-30): hele RR als webapp in de browser op
hetzelfde adres als de webkast. Schermen: gewoon blauw scherm,
zelftest + code in de browser (eerste keer instellen + herhalen,
daarna invoeren; alleen salt + PBKDF2-hash op het toestel, code
zelf nooit bewaard/gelogd), oude kast foto groot met Kast-menu
linksboven (alleen Verhaal, Eigen foto toevoegen, Web zoeken),
roze toetsenbord links boven het hartje, verhaal/typen vol
venster met X terug, sluiten wist de sleutel en gaat terug naar
blauw. Verkeerde code: alleen de saaie zelftestuitslag.
PWA: manifest + icoon + service worker (netwerk-eerst, cache
alleen offline-vangnet, pakket/bus nooit in cache).
Pakket ophalen in de browser via Drive-fetch (CORS * op het
versiebestand gecontroleerd 2026-12-30); in de app blijft dat
via de brug. Eigen foto in de browser via de browser-kiezer,
versleuteld met een uit de code afgeleide sleutel, alleen op
dit toestel; Google Foto's als enige bron is in de browser niet
te dwingen. Web zoeken kan in de browser niet (geen brug),
eerlijke melding in beeld. Typen/verhaal nog "Nog geen
antwoord" tot de brug-antwoordkant er is.

Eenmalige koppeling via de Muse-app (v1.6, Roberts keuze
"Kies maar" na voorbeeld): na juiste code maakt de browser een
sleutelpaar, zet alleen publieke sleutel + nonce + vervaltijd
(5 minuten) op de bus en toont een koppelcode (hash van
publieke sleutel + nonce). Robert zegt die code in de Muse-app;
daar wordt de pakketsleutel alleen versleuteld met de publieke
sleutel van dat toestel teruggestuurd. Privésleutel blijft in
het geheugen van het scherm, daarna staat de pakketsleutel
gewikkeld onder de code in IndexedDB en is volgende keer
alleen de code nodig. Telefoon en tablet elk één keer koppelen.
Verkeerde/verlopen/hergebruikte code: geen kast, eerlijke
melding. Sleutel nooit in pagina, chat, link of log. APK
v10.16 met ingebouwde webkast v1.4 blijft ongewijzigd als
terugval; deze webversie loopt daar bewust vooruit en wordt
niet in de APK-assets gekopieerd.

Screenshot is in de webapp toegestaan (Robert 21:04), geen
blokkade; dat is het verschil met de APK. Telefoon en tablet:
zelfde schermen, kleine-schermregels onder 520px.

Tests: `node test/test.mjs` (10/10, test 7 bekende race) en
`node test/dom.mjs` (9 schermen, code-flow/blauw/zelftest
geoefend). Geen builder-toesteltest; Roberts tablet beslist.

## Bestanden

- `index.html` — schermen + stijl (donker, grote tikknoppen, versie
  zichtbaar, footer).
- `app.js` — pagina-logica. Bovenaan `CONFIG` met `versieId`,
  `basisId` (Drive-ids ingevuld) en `versie`.
- `pakket.js` — kern: AES-GCM ontsleutelen/versleutelen
  (nonce12|tag16|ciphertext), zip parsen (central directory, stored
  + deflate), catalogusregels. Werkt in browser en node.
- `test/test.mjs` — node-test met dummy pakket.
- `test/dom.mjs` — DOM-harness code-flow.
- `manifest.webmanifest`, `icon.svg`, `sw.js` — PWA.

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

- Bij openen: `versie.json` en pakketten ophalen via de
  app-brug `KastBrug.haalPakket(id, callbackId)`; Android
  downloadt zelf van Drive (alleen strikt id, https, max 64MB)
  en geeft versleutelde bytes in stukjes base64 terug via
  `window.kastPakketKlaar`. Fetch vanuit de pagina naar Drive
  faalde op het toestel deterministisch ("Openen lukte niet").
  Vorm versie: `{"versie":N,"nieuw":aantal,"stukjes":[driveIds]}`.
  Offline valt de pagina terug op de laatst bekende stukjes-lijst.
- Fouten tonen een eerlijke reden: sleutel ontbreekt/klopt
  niet, pakket ophalen deel x van y, ontsleutelen deel x van y,
  eigen foto's laden. Geen vage verbindingstekst.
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
  ids uit `CONFIG`/versie.json; ophalen loopt via de brug.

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
