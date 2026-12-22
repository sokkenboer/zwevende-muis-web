'use strict';
/* Zwevende Muis webversie v2.17 — Gemini Live praat, Shopping List schrijft echt.
   Sleutel + deelcode op dit toestel (localStorage); sleutel synct versleuteld
   met de deelcode, nooit in de code of onversleuteld naar de server.
   Bij openen meteen live proberen; browser kan microfoon zonder tik tegenhouden.
   App sluiten/verbergen stopt live en microfoon direct. */
var VERSIE = 'v2.17 web';
var VERSIENUMMER = '2.17';

/* Versienummers vergelijken ('2.11' > '2.9'). Pure logica, in Node getest. */
function versieNieuwere(a, b) {
  var pa = String(a || '').split('.'), pb = String(b || '').split('.');
  for (var i = 0; i < Math.max(pa.length, pb.length); i++) {
    var na = parseInt(pa[i], 10) || 0, nb = parseInt(pb[i], 10) || 0;
    if (na !== nb) return na > nb;
  }
  return false;
}

/* Microfoon gevoeliger (Robert 2026-12-22): zachte stem beter oppikken.
   Ruisonderdrukking uit, omdat die zachte spraak weg kan drukken; echo-
   onderdrukking en automatische versterking aan. Alleen ideal-waarden,
   zodat een browser die iets niet kan het gesprek niet weigert. */
var MIC_INSTELLINGEN = { audio: {
  echoCancellation: { ideal: true },
  noiseSuppression: { ideal: false },
  autoGainControl: { ideal: true },
  channelCount: { ideal: 1 }
} };
/* Adaptieve versterking, nog gevoeliger (Robert 2026-12-22): zachte
   stem omhoog (tot 8x), harde stem omlaag, met zachte begrenzing
   tegen oversturing. Onder de ruisvloer zakt de versterking rustig
   terug naar 2x, zodat achtergrondruis en echo niet worden opgeblazen
   tot onverstaanbaar. Pure logica, in Node getest. */
function micGain(rms, vorige) {
  var doel = rms > 0.0015 ? Math.min(8, Math.max(1, 0.18 / rms)) : 2;
  var g = (vorige || 2) + (doel - (vorige || 2)) * 0.45;
  return Math.min(8, Math.max(1, g));
}
function versterk(v, gain) {
  var x = v * gain;
  return x / (1 + Math.abs(x)); /* zachte limiter, nooit hard clippen */
}
/* Stemvolume harder (Robert 2026-12-22): haar stem en gesproken
   bevestigingen luider, zonder oversturing. Lineair versterken tot
   0,85, daarboven zachte begrenzing die onder 1,0 blijft, dus nooit
   hard clippen of vervormen. Het toestelvolume telt zelf ook mee.
   Pure logica, in Node getest. */
var UITVOER_GAIN = 1.7;
function uitvoerVolume(v) {
  var x = v * UITVOER_GAIN, a = Math.abs(x);
  if (a <= 0.85) return x;
  return (x < 0 ? -1 : 1) * (0.85 + 0.15 * (1 - Math.exp(-(a - 0.85) / 0.15)));
}
/* "stop" sluit af, ook varianten en klankfouten; geen stopcontact e.d. */
function isStopCommando(tekst) {
  var t = ' ' + norm(tekst) + ' ';
  return /\b(stop|stopp|stop maar|stop ermee|ophouden|hou op|stil maar|zwijg)\b/.test(t) &&
    !/\bstopcontact|stoppenkast|busstop|stopwoord\b/.test(t);
}
var INSTRUCTIE = 'Je bent Muis, een vrolijke, warme, spontane assistente. Taal is uitsluitend Nederlands: luister alleen naar Nederlands, transcribeer alleen in het Nederlands en antwoord alleen in het Nederlands. Nooit Arabisch, nooit Arabische woorden en nooit transliteratie uit een andere taal; klinkt iets onduidelijk, interpreteer het als Nederlands of vraag één keer rustig in het Nederlands: Wat zei je? ' +
  'Antwoord alleen op de vraag of het commando, maximaal 1 korte zin. Geen inleiding, geen afsluiting, geen herhaling van de vraag, geen extra uitleg en geen geklets. Bevestiging alleen met het woord: Gedaan. Alleen bij echte twijfel stel je één korte vraag. Verzin niets. Luister extra goed naar zachte Nederlandse spraak en denk mee met klankfouten, bijvoorbeeld gehakt dat als gebak klinkt, winkel- en productnamen en ingesproken woorden die net anders klinken. Begrijp brede Nederlandse zinnen: vrije woordvolgorde, halve zinnen die je uit de context aanvult, ingeslikte of dialectwoorden en synoniemen zoals doe erbij, schrijf op, ik heb nodig, haal even of koop voor op de lijst zetten, en bel, app of stuur een berichtje voor bellen en WhatsApp. Herken winkel- en productnamen ook als ze fonetisch of half verstaanbaar binnenkomen. Ben je echt onzeker wat Robert bedoelt, of twijfel je tussen twee producten of winkels, voer dan niets uit maar vraag kort: Bedoelde je <wat je denkt>? Versta je het helemaal niet, zeg dan alleen één keer: Wat zei je? Zeg daarna niets over typen. ' +
  'Zeg zijn naam bijna nooit, alleen in de begroeting. ' +
  'Boodschappenlijst: bekende winkels zijn Aldi, Aldi Duitsland, Jumbo, Lidl, Albert Heijn, Action, Turkse Toko, Sam\'s Toko, Nettorama, Plus, Dirk, Hoogvliet, Spar en Ekoplaza, plus winkels die Robert zelf noemt als bekende winkel. Luister naar die namen: Sam\'s Toko klinkt soms als Sams Toko, Sam toko of Sam Stolp; bedoelt Robert duidelijk Sam\'s Toko, gebruik dan exact Sam\'s Toko en verzin nooit een winkel zoals Sam Stolp. Bij twijfel over een winkel voer je niets uit en vraag je: Bedoelde je Sam\'s Toko? ' +
  'Een vraag blijft een vraag: begint Robert met hoe, wat, waarom, wanneer of waar, bijvoorbeeld "Hoe zet ik pasta in de lijst bij Sam\'s Toko?", beantwoord of leg dat dan kort uit en roep GEEN lijstfunctie aan en voeg niets toe. ' +
  'Zegt Robert "zet <product> bij (de) <winkel>", roep dan ALTIJD meteen zet_op_lijst aan met product en bekende winkel. Zegt hij "zet <product> in de lijst" of "zet <product> op de lijst" zonder winkel, roep dan zet_op_lijst aan met alleen het product en geen winkel; de app vraagt dan Bij welke winkel? met knoppen. Zeg vooraf niets en beweer nooit dat iets op de lijst staat voordat het functieresultaat terug is. Bevestig pas nadat het functieresultaat bevestigt dat schrijven en teruglezen gelukt zijn, alleen met: Gedaan. Zeg Gedaan nooit vooraf, nooit tijdens het schrijven en nooit bij een timeout of fout. ' +
  'Verwijderen kan echt: "verwijder <product> bij <winkel>" of "verwijder <product>" wordt verwijder_van_lijst. Verplaatsen kan echt: "verplaats <product> van <winkel> naar <winkel>" of "verplaats <product> naar <winkel>" wordt verplaats_op_lijst. Zeg nooit dat verwijderen of verplaatsen niet kan. Ontbreekt product of doelwinkel, vraag daar kort naar en voer niets uit. ' +
  'Begint Robert met het woord muisje, dan is dat een privé-wens aan Muse over de app zelf: ' +
  'roep dan ALTIJD meteen de functie muisje_wens aan met de wens zonder het woord muisje. ' +
  'Zeg vooraf niets, voer zelf niets uit en bouw of beslis niets; de app stuurt de wens ' +
  'versleuteld door naar Muse en bevestigt zelf. Zeg daarna niets meer over de wens. ' +
  'Zoeken op internet: zegt Robert "zoek ..." of vraagt hij iets dat actuele internetinformatie ' +
  'nodig heeft, zoals openingstijden, prijzen of nieuws, roep dan ALTIJD meteen de functie ' +
  'zoek_internet aan met de zoekvraag. Zeg vooraf niets en verzin nooit openingstijden of andere ' +
  'feiten. Lees daarna alleen het antwoord uit het functieresultaat voor, in maximaal 1 korte zin, en zeg verder niets. ' +
  'Verder roep je altijd meteen de passende functie aan, zonder vooraf iets te zeggen: ' +
  '"bel <naam>" wordt bel_contact, "stuur WhatsApp naar <naam>: <tekst>" wordt whatsapp_bericht, ' +
  '"wat staat er bij <winkel>" wordt lees_lijst, "wat is er in de aanbieding bij <winkel>" wordt ' +
  'aanbiedingen, en "wat heb ik vandaag" wordt vandaag. Zelf bellen of verzenden kun je niet; ' +
  'de app zet het klaar en Robert tikt zelf. Lees alleen het functieresultaat voor, maximaal 1 korte zin, en zeg verder niets.';
var MODELLEN = ['models/gemini-4-live', 'models/gemini-3.8-live'];

/* ---------- pure logica (ook in Node getest) ---------- */
function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}
function parseZet(tekst) {
  if (isVraagTekst && isVraagTekst(tekst)) return null;
  var t = ' ' + norm(tekst) + ' ';
  var m = t.match(/\b(?:zet|set)\s+(.+?)\s+(?:op de lijst\s+)?bij\s+(?:de\s+|het\s+)?([a-z0-9 ]+?)(?:\s+op de lijst)?\s*$/);
  if (!m) return null;
  var product = m[1].replace(/\s+op de lijst$/, '').trim();
  var winkel = m[2].replace(/\s+op de lijst$/, '').trim();
  if (!product || !winkel || product === 'op de lijst') return null;
  return { product: product, winkel: winkel };
}
/* "zet pasta in de lijst" zonder winkel: Muis vraagt waar. */
function parseZetZonderWinkel(tekst) {
  if (isVraagTekst(tekst) || parseZet(tekst)) return null;
  var t = String(tekst || '').trim().replace(/[.!?]+$/, '').trim();
  var m = t.match(/^(?:zet|doe|schrijf|voeg toe)\s+(.+?)(?:\s+(?:in|op) de lijst)?$/i);
  if (!m) return null;
  var product = m[1].replace(/\s+(?:in|op) de lijst$/i, '').trim();
  if (!product || /^(op|in) de lijst$/i.test(product)) return null;
  if (norm(product).split(' ').length > 4) return null;
  return { product: product };
}
function parseVerplaats(tekst) {
  if (isVraagTekst(tekst)) return null;
  var t = String(tekst || '').trim().replace(/[.!?]+$/, '').trim();
  var m = t.match(/^(?:verplaats|zet over|breng)\s+(.+?)\s+van\s+(?:de\s+|het\s+)?(.+?)\s+naar\s+(?:de\s+|het\s+)?(.+)$/i);
  if (m) return { product: m[1].trim(), van: m[2].trim(), naar: m[3].trim() };
  m = t.match(/^(?:verplaats|zet over|breng)\s+(.+?)\s+naar\s+(?:de\s+|het\s+)?(.+)$/i);
  if (m && !/^(mijn|de) lijst$/i.test(m[2].trim()))
    return { product: m[1].trim(), van: '', naar: m[2].trim() };
  if (/^(?:verplaats|zet over|breng)\b/i.test(t)) return { product: '', van: '', naar: '' };
  return null;
}
var STANDAARD_WINKELS = ['Aldi', 'Aldi Duitsland', 'Jumbo', 'Lidl', 'Albert Heijn', 'Action',
  'Turkse Toko', "Sam's Toko", 'Nettorama', 'Plus', 'Dirk', 'Hoogvliet', 'Spar', 'Ekoplaza'];
var WINKEL_VARIANTEN = {
  'sams toko': "Sam's Toko", 'sam toko': "Sam's Toko", 'samstoko': "Sam's Toko",
  'sam stolp': "Sam's Toko", 'sams stolp': "Sam's Toko", 'sam stop': "Sam's Toko",
  'turkse toko': 'Turkse Toko', 'turk toko': 'Turkse Toko', 'mediterrane': 'Turkse Toko',
  'appie': 'Albert Heijn', 'albert hein': 'Albert Heijn', 'ah': 'Albert Heijn'
};
function canonWinkel(naam) {
  var n = norm(naam);
  if (WINKEL_VARIANTEN[n]) return WINKEL_VARIANTEN[n];
  if (n === 'aldi' || n === 'aldi nederland') return 'Aldi Nederland';
  for (var i = 0; i < STANDAARD_WINKELS.length; i++)
    if (norm(STANDAARD_WINKELS[i]) === n) return STANDAARD_WINKELS[i];
  return String(naam || '').trim().replace(/\b\w/g, function (c) { return c.toUpperCase(); });
}
function winkelGelijk(a, b) {
  var na = norm(a), nb = norm(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (norm(canonWinkel(a)) === norm(canonWinkel(b))) return true;
  /* Hernoemde Aldi blijft dezelfde als Aldi Nederland, nooit Duitsland. */
  var aldi = function (x) { return x === 'aldi' || x === 'aldi nederland'; };
  return aldi(na) && aldi(nb);
}
function bewerkAfstand(a, b) {
  var d = [];
  for (var i = 0; i <= a.length; i++) { d[i] = [i]; }
  for (var j = 1; j <= b.length; j++) d[0][j] = j;
  for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
  return d[a.length][b.length];
}
/* "muisje, <wens>" = privé-wens aan Muse over de app (Robert 2026-12-22).
   Nergens zichtbaar in knoppen of voorbeelden. Geeft de wens terug of null. */
function parseMuisje(tekst) {
  var m = String(tekst || '').match(/^\s*(?:hee\s+|hey\s+|hallo\s+)?(?:muisje|muis\s+je|mutje|mutsje|muts\s+je|meusje|muisjes)\b[\s,.:;!-]*([\s\S]*)$/i);
  if (!m) return null;
  var wens = m[1].trim().replace(/[.!?]+$/, '').trim();
  return wens || null;
}
/* Directe layoutwensen gebeuren meteen op het toestel, zoals Shopping List;
   al het andere is een bouwwens voor de brievenbus. */
function layoutWens(wens) {
  var c = ' ' + norm(wens) + ' ';
  var groter = /\b(groter|groot)\b/.test(c), kleiner = /\b(kleiner|klein)\b/.test(c);
  if (/\b(alles normaal|normaal|standaard|reset|herstel)\b/.test(c)) return { soort: 'normaal', label: 'Alles normaal' };
  if (/\b(donker|donkere)\b/.test(c)) return { soort: 'thema', waarde: 'donker', label: 'Donker' };
  if (/\b(licht|lichte|wit)\b/.test(c)) return { soort: 'thema', waarde: 'licht', label: 'Licht' };
  if ((groter || kleiner) && /\b(jezelf|muis|avatar|foto|venster)\b/.test(c))
    return { soort: 'muis', delta: groter ? 0.15 : -0.15, label: groter ? 'Muis groter' : 'Muis kleiner' };
  if ((groter || kleiner) && /\b(tekst|letters|lettertype)\b/.test(c))
    return { soort: 'tekst', delta: groter ? 0.1 : -0.1, label: groter ? 'Tekst groter' : 'Tekst kleiner' };
  if ((groter || kleiner) && /\b(knoppen|knop)\b/.test(c))
    return { soort: 'knop', delta: groter ? 0.1 : -0.1, label: groter ? 'Knoppen groter' : 'Knoppen kleiner' };
  return null;
}
/* Spraakgestuurd zoeken (Robert 2026-12-22): "zoek ...",
   "wat zijn de openingstijden van ...", "wanneer is ... open".
   Geeft de zoekvraag terug of null. */
function parseZoek(tekst) {
  var t = String(tekst || '').trim().replace(/[.!?]+$/, '').trim();
  var m = t.match(/^(?:hee\s+|hey\s+)?(?:zoek|zoeken|google)\s+(?:even\s+|op internet\s+|op het internet\s+)?(.+)$/i);
  if (m && m[1].trim()) return m[1].trim();
  if (/openingstijden|hoe laat.*\b(open|dicht)\b|wanneer.*\b(open|dicht)\b/i.test(t)) return t;
  return null;
}
/* Getypt onderscheid (Robert 2026-12-22, screenshot "Boter" ging zoeken):
   kort product zonder vraagwoord = boodschap, Muis vraagt de winkel.
   Vraagwoord, vraagteken of zoekcommando = vraag, stil antwoord met bron.
   Eén los woord dat geen product hoeft te zijn = twijfel, Muis vraagt. */
function classificeerGetypt(tekst) {
  var t = String(tekst || '').trim();
  var schoon = t.replace(/[.!]+$/, '').trim();
  var n = norm(schoon);
  var woorden = n ? n.split(' ') : [];
  if (!woorden.length) return { soort: 'twijfel', product: '' };
  if (/\?\s*$/.test(t)) return { soort: 'vraag' };
  if (parseZoek(t)) return { soort: 'vraag' };
  if (/^(wat|wanneer|waar|waarom|hoe|wie|welke|welk|hoeveel|hoe laat|is|zijn|heeft|hebben|kan|kun|kunt|wordt|worden|gaat|gaan|doet|mag|moet|wil|weet|vertel|leg uit|zoek|google)\b/.test(n))
    return { soort: 'vraag' };
  if (/\b(openingstijden|aanbieding|aanbiedingen|folder|nieuws|weerbericht)\b/.test(n) && woorden.length > 1)
    return { soort: 'vraag' };
  /* "boter bij aldi" zonder zet: product + winkel ineen */
  var m = schoon.match(/^(.+?)\s+bij\s+(?:de\s+|het\s+)?(.+)$/i);
  if (m && woorden.length <= 5) return { soort: 'boodschap', product: m[1].trim(), winkel: m[2].trim() };
  /* "zet boter" zonder winkel */
  var zonder = parseZetZonderWinkel(schoon);
  if (zonder) return { soort: 'boodschap', product: zonder.product };
  if (woorden.length === 1 && /^(weer|agenda|nieuws|tijd|datum|vandaag|morgen|hallo|hoi|bedankt|ja|nee|stop)$/.test(n))
    return { soort: 'twijfel', product: schoon };
  if (woorden.length <= 3) return { soort: 'boodschap', product: schoon };
  return { soort: 'vraag' };
}
/* Begroeting niet gelijk bij openen (Robert 2026-12-22): eerst pauze. */
var BEGROETING_PAUZE_MS = 1800;
/* Is dit een vraag (en dus nooit een winkelnaam)? */
function isVraagTekst(tekst) {
  var t = String(tekst || '').trim();
  if (/\?\s*$/.test(t)) return true;
  if (parseZoek(t)) return true;
  var n = norm(t);
  if (/^(wat|wanneer|waar|waarom|hoe|wie|welke|welk|hoeveel|hoe laat|is|zijn|heeft|hebben|kan|kun|kunt|wordt|worden|gaat|gaan|doet|mag|moet|wil|weet|vertel|leg uit|zoek|google)\b/.test(n)) return true;
  if (/\b(ik wil weten|kun je|weet je|leg .* uit|hoe wordt|hoe werkt)\b/.test(n)) return true;
  return false;
}
/* Alleen een bekende winkel accepteren als antwoord op "Bij welke
   winkel?" (Robert 2026-12-22: een vraag werd winkelnaam, boter ging
   naar een verzonnen winkel). Geeft de echte winkelnaam of null. */
function matchWinkel(invoer, winkels) {
  var schoon = String(invoer || '').trim().replace(/^(bij\s+)?(de\s+|het\s+)?/i, '').replace(/[.!?]+$/, '').trim();
  if (!schoon || isVraagTekst(schoon)) return null;
  var n = norm(schoon);
  var lijst = [];
  (winkels || []).concat(STANDAARD_WINKELS).forEach(function (w) {
    if (w && !lijst.some(function (x) { return winkelGelijk(x, w); })) lijst.push(w);
  });
  for (var i = 0; i < lijst.length; i++)
    if (winkelGelijk(lijst[i], schoon)) return lijst[i];
  if (n === 'aldi') {
    for (var j = 0; j < lijst.length; j++)
      if (/^aldi\b/.test(norm(lijst[j])) && !/duitsland/.test(norm(lijst[j]))) return lijst[j];
  }
  /* Duidelijke klankvariant alleen: unieke beste match, kleine afstand.
     Sam Stolp staat als variant hierboven; willekeurige namen blijven null,
     dus er wordt nooit een verzonnen winkel gemaakt. */
  var beste = null, besteAfstand = 99, tweede = 99;
  lijst.forEach(function (w) {
    var d = bewerkAfstand(n, norm(w));
    if (d < besteAfstand) { tweede = besteAfstand; besteAfstand = d; beste = w; }
    else if (d < tweede) tweede = d;
  });
  var grens = n.length >= 8 ? 2 : 1;
  if (beste && besteAfstand <= grens && tweede > besteAfstand) return beste;
  return null;
}
function zoekLink(vraag) {
  return 'https://www.google.com/search?q=' + encodeURIComponent(String(vraag || ''));
}
/* "zoek Hoe wordt boter gemaakt?" is dezelfde vraag zonder zoekwoord. */
function schoonZoekVraag(tekst) {
  var t = String(tekst || '').trim();
  return parseZoek(t) || t;
}
/* Eerlijke, korte foutreden uit Gemini, geen vage eigenwijs-tekst en
   nooit de sleutel zelf. Pure logica, in Node getest. */
function zoekFoutTekst(fout) {
  var code = fout && fout.status ? Number(fout.status) : 0;
  var status = String((fout && fout.apiStatus) || '');
  var msg = String((fout && fout.message) || fout || '');
  if (/geen sleutel|missing.*key|no key/i.test(msg))
    return 'Er staat geen Gemini-sleutel op dit toestel. Plak hem één keer bij Eenmalig instellen en tik Bewaar.';
  if (code === 400 && /api key|api_key|key not valid|invalid.*key/i.test(msg))
    return 'Gemini weigert de sleutel op dit toestel (fout 400: sleutel ongeldig). Plak een nieuwe gratis Gemini-sleutel bij Eenmalig instellen.';
  if (code === 401 || code === 403)
    return 'Gemini weigert toegang met deze sleutel (fout ' + code + (status ? ' ' + status : '') + '). Controleer de sleutel in Google AI Studio.';
  if (code === 429 || status === 'RESOURCE_EXHAUSTED')
    return 'Gemini-limiet bereikt voor deze sleutel (fout 429). Probeer het later opnieuw.';
  if (code === 404 || status === 'NOT_FOUND')
    return 'Het Gemini-model bestaat niet meer voor deze sleutel (fout 404).';
  if (code >= 500)
    return 'Gemini-serverfout (fout ' + code + '). Probeer het zo opnieuw.';
  if (/abort|timeout|timed out/i.test(msg))
    return 'Gemini antwoordde niet op tijd. Probeer het opnieuw.';
  if (/failed to fetch|network|load failed/i.test(msg))
    return 'Geen verbinding met Gemini. Controleer internet en probeer opnieuw.';
  if (code) return 'Gemini-fout ' + code + (status ? ' (' + status + ')' : '') + (msg ? ': ' + msg.slice(0, 180) : '');
  return msg ? 'Zoeken mislukte: ' + msg.slice(0, 180) : 'Zoeken mislukte door een onbekende fout.';
}
/* Antwoord + bronnen uit een Gemini generateContent-antwoord met
   Google Search-grounding. Alleen wat de bron teruggeeft, niets verzonnen. */
function parseZoekAntwoord(json) {
  var kandidaten = (json && json.candidates) || [];
  for (var i = 0; i < kandidaten.length; i++) {
    var cand = kandidaten[i];
    var tekst = ((cand.content && cand.content.parts) || [])
      .filter(function (p) { return !p.thought; })
      .map(function (p) { return p.text || ''; }).join('').trim();
    if (!tekst) continue;
    var bronnen = [];
    var chunks = (cand.groundingMetadata && cand.groundingMetadata.groundingChunks) || [];
    chunks.forEach(function (c) {
      if (c.web && c.web.uri) bronnen.push({ titel: c.web.title || c.web.uri, url: c.web.uri });
    });
    return { tekst: tekst, bronnen: bronnen };
  }
  return null;
}
/* Alle vastgehouden ideeën erin (Robert 2026-12-22 "Ja, alles erin"):
   bel <naam>, WhatsApp klaarzetten, vandaag, lijst voorlezen, aanbiedingen. */
function parseBel(tekst) {
  var m = String(tekst || '').trim().match(/^(?:bel|bellen naar|bel naar)\s+(.+)$/i);
  return m ? m[1].trim().replace(/[.!?]+$/, '') : null;
}
function parseWhatsApp(tekst) {
  var m = String(tekst || '').trim().match(/^(?:stuur|zend|whatsapp)\s+(?:een\s+)?whatsapp(?:-bericht)?\s+naar\s+([^:]+?)(?:\s*:\s*|\s+dat\s+|\s+met\s+tekst\s+)([\s\S]+)$/i);
  if (!m) return null;
  return { naam: m[1].trim(), tekst: m[2].trim() };
}
function parseLijst(tekst) {
  var t = String(tekst || '').trim();
  var m = t.match(/^wat staat er (?:op de lijst\s+)?bij\s+(?:de\s+|het\s+)?(.+?)[?.!]*$/i) ||
          t.match(/^lees (?:de lijst\s+)?(?:van|bij)\s+(?:de\s+|het\s+)?(.+?)(?:\s+voor)?[?.!]*$/i);
  return m ? m[1].trim() : null;
}
function parseAanbieding(tekst) {
  var m = String(tekst || '').trim().match(/^wat is er in de aanbieding bij\s+(?:de\s+|het\s+)?(.+?)[?.!]*$/i) ||
          String(tekst || '').trim().match(/^aanbiedingen (?:van|bij)\s+(?:de\s+|het\s+)?(.+?)[?.!]*$/i);
  return m ? m[1].trim() : null;
}
/* Verwijderen van de lijst, typen en spraak (Robert 2026-12-22):
   "verwijder melk bij de Aldi" of "verwijder melk". */
function parseVerwijder(tekst) {
  if (isVraagTekst(tekst)) return null;
  var t = String(tekst || '').trim().replace(/[.!?]+$/, '');
  var m = t.match(/^(?:verwijder|haal|schrap)\s+(.+?)\s+(?:van de lijst\s+)?bij\s+(?:de\s+|het\s+)?(.+)$/i);
  if (m) return { product: m[1].replace(/\s+van de lijst$/, '').trim(), winkel: m[2].trim() };
  m = t.match(/^(?:verwijder|haal|schrap)\s+(.+?)(?:\s+van de lijst)?$/i);
  if (m && m[1].trim()) return { product: m[1].trim(), winkel: '' };
  return null;
}
function verwijderUitPayload(payload, product, winkel, nu) {
  nu = nu || Date.now();
  var data;
  try { data = JSON.parse(payload || '{}'); } catch (e) { data = {}; }
  var gevonden = [];
  (data.stores || []).forEach(function (st) {
    if (st.deleted) return;
    if (winkel && !winkelGelijk(st.name, winkel)) return;
    (st.items || []).forEach(function (it) {
      if (!it.deleted && !it.done && norm(it.name) === norm(product)) {
        it.deleted = true; it.updatedAt = nu;
        gevonden.push({ product: it.name, winkel: st.name });
      }
    });
  });
  return { payload: JSON.stringify(data), gevonden: gevonden };
}
function verplaatsInPayload(payload, product, van, naar, nu) {
  nu = nu || Date.now();
  var data;
  try { data = JSON.parse(payload || '{}'); } catch (e) { data = {}; }
  if (!Array.isArray(data.stores)) data.stores = [];
  var bron = null, item = null;
  data.stores.forEach(function (st) {
    if (st.deleted || item) return;
    if (van && !winkelGelijk(st.name, van)) return;
    if (winkelGelijk(st.name, naar)) return;
    (st.items || []).forEach(function (it) {
      if (!item && !it.deleted && !it.done && norm(it.name) === norm(product)) { bron = st; item = it; }
    });
  });
  if (!item) return { payload: JSON.stringify(data), gevonden: null };
  item.deleted = true; item.updatedAt = nu;
  var doelNaam = canonWinkel(naar);
  var doel = null;
  data.stores.forEach(function (st) { if (!doel && !st.deleted && winkelGelijk(st.name, doelNaam)) doel = st; });
  if (!doel) {
    var id = slug(doelNaam), basis = id, i = 2;
    while (data.stores.some(function (x) { return x.id === id; })) id = basis + '-' + (i++);
    var maxPos = data.stores.reduce(function (a, x) { return Math.max(a, x.pos || 0); }, -1);
    doel = { id: id, name: doelNaam, deleted: false, updatedAt: nu, pos: maxPos + 1, items: [] };
    data.stores.push(doel);
  }
  if (!Array.isArray(doel.items)) doel.items = [];
  var bestaand = null;
  doel.items.forEach(function (it) { if (!bestaand && norm(it.name) === norm(item.name)) bestaand = it; });
  if (bestaand) { bestaand.deleted = false; bestaand.done = false; bestaand.updatedAt = nu; }
  else doel.items.push({ id: 'zm' + nu.toString(36) + Math.random().toString(36).slice(2, 7),
    name: item.name, qty: item.qty || '', done: false, detail: item.detail || '', deleted: false, updatedAt: nu });
  return { payload: JSON.stringify(data),
    gevonden: { product: item.name, van: bron.name, naar: doel.name } };
}
function parseVandaag(tekst) {
  return /\bwat heb ik vandaag\b|\bagenda\b.*\bvandaag\b|\bweer\b.*\bvandaag\b/i.test(String(tekst || ''));
}
function schoonNummer(n) {
  var s = String(n || '').replace(/[\s().-]/g, '');
  if (s.indexOf('00') === 0) s = '+' + s.slice(2);
  return /^\+?\d{6,15}$/.test(s) ? s : '';
}
function cap(s) { s = String(s || '').trim(); return s ? s[0].toUpperCase() + s.slice(1) : s; }
function slug(s) { return norm(s).replace(/ /g, '-') || 'winkel'; }
/* Voeg toe aan payload-object; geeft {payload, product, winkel} terug. */
function addToPayload(payload, product, winkel, nu) {
  nu = nu || Date.now();
  var data;
  try { data = JSON.parse(payload || '{}'); } catch (e) { data = {}; }
  if (!Array.isArray(data.stores)) data.stores = [];
  var winkelNaam = canonWinkel(winkel);
  var store = null;
  data.stores.forEach(function (s) { if (!store && !s.deleted && winkelGelijk(s.name, winkelNaam)) store = s; });
  if (!store) {
    var id = slug(winkelNaam), basis = id, i = 2;
    while (data.stores.some(function (s) { return s.id === id; })) id = basis + '-' + (i++);
    var maxPos = data.stores.reduce(function (a, s) { return Math.max(a, s.pos || 0); }, -1);
    store = { id: id, name: winkelNaam, deleted: false, updatedAt: nu, pos: maxPos + 1, items: [] };
    data.stores.push(store);
  }
  if (!Array.isArray(store.items)) store.items = [];
  var productNaam = cap(product), item = null;
  store.items.forEach(function (it) { if (!item && norm(it.name) === norm(productNaam)) item = it; });
  if (item) { item.done = false; item.deleted = false; item.updatedAt = nu; }
  else store.items.push({ id: 'zm' + nu.toString(36) + Math.random().toString(36).slice(2, 7),
    name: productNaam, qty: '', done: false, detail: '', deleted: false, updatedAt: nu });
  return { payload: JSON.stringify(data), product: productNaam, winkel: store.name };
}
function payloadHeeft(payload, product, winkel) {
  try {
    var data = JSON.parse(payload || '{}');
    return (data.stores || []).some(function (s) {
      return !s.deleted && winkelGelijk(s.name, winkel) &&
        (s.items || []).some(function (it) { return !it.deleted && !it.done && norm(it.name) === norm(product); });
    });
  } catch (e) { return false; }
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { parseZet: parseZet, parseMuisje: parseMuisje, parseZoek: parseZoek, zoekLink: zoekLink, schoonZoekVraag: schoonZoekVraag, zoekFoutTekst: zoekFoutTekst, parseZoekAntwoord: parseZoekAntwoord, parseBel: parseBel, parseWhatsApp: parseWhatsApp, parseLijst: parseLijst, parseAanbieding: parseAanbieding, parseVandaag: parseVandaag, parseVerwijder: parseVerwijder, parseZetZonderWinkel: parseZetZonderWinkel, parseVerplaats: parseVerplaats, verplaatsInPayload: verplaatsInPayload, STANDAARD_WINKELS: STANDAARD_WINKELS, winkelGelijk: winkelGelijk, classificeerGetypt: classificeerGetypt, isVraagTekst: isVraagTekst, matchWinkel: matchWinkel, BEGROETING_PAUZE_MS: BEGROETING_PAUZE_MS, verwijderUitPayload: verwijderUitPayload, schoonNummer: schoonNummer, layoutWens: layoutWens, canonWinkel: canonWinkel, addToPayload: addToPayload, payloadHeeft: payloadHeeft, versieNieuwere: versieNieuwere, micGain: micGain, versterk: versterk, uitvoerVolume: uitvoerVolume, UITVOER_GAIN: UITVOER_GAIN, isStopCommando: isStopCommando, MIC_INSTELLINGEN: MIC_INSTELLINGEN, VERSIENUMMER: VERSIENUMMER };
}

/* ---------- browser ---------- */
if (typeof document !== 'undefined') {
  var $ = function (id) { return document.getElementById(id); };
  var LS_KEY = 'zwevende_muis_web_gemini_key', LS_CODE = 'zwevende_muis_web_deelcode',
      LS_KEY_TS = 'zwevende_muis_web_gemini_key_ts';
  var ws = null, stream = null, actx = null, processor = null, source = null;
  var playCtx = null, playNext = 0, playingUntil = 0;
  var actief = false, setupKlaar = false, poging = 0, laatsteSpraak = 0, stilTimer = null;
  var chatOpen = false; /* stille typconversatie (Robert 2026-12-22) */
  var transcriptOpen = false; /* live transcript zichtbaar, niet stil */
  var liveBubbels = { ik: null, muis: null };
  var begroetingTimer = null;
  var inputTekst = '', outputTekst = '', toolSleutel = '', vangnetSleutel = '', wensSleutel = '', zoekSleutel = '', greeted = false;
  var lijstActieBezig = false;

  function status(t) { $('status').textContent = t; }
  /* WhatsApp-achtige ballonnen in de stille typchat: Robert rechts,
     Muis links, antwoorden alleen tekst, knop in de ballon waar nodig. */
  function chatBericht(tekst, wie, knopTekst, url, knoppen) {
    var bak = $('chatBerichten');
    if (!bak || !tekst) return;
    var b = document.createElement('div');
    b.className = 'bubbel ' + (wie === 'ik' ? 'ik' : 'muis');
    b.textContent = tekst;
    if (url) {
      var a = document.createElement('a');
      a.href = url; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = knopTekst || 'Openen';
      b.appendChild(document.createElement('br'));
      b.appendChild(a);
    }
    if (knoppen && knoppen.length) {
      var rij = document.createElement('div');
      rij.className = 'bubbelKnoppen';
      knoppen.forEach(function (k) {
        var knop = document.createElement('button');
        knop.type = 'button';
        knop.textContent = k.tekst;
        knop.addEventListener('click', function () {
          Array.prototype.forEach.call(rij.querySelectorAll('button'), function (x) { x.disabled = true; });
          k.actie();
        });
        rij.appendChild(knop);
      });
      b.appendChild(rij);
    }
    bak.appendChild(b);
    bak.scrollTop = bak.scrollHeight;
    try { b.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
    return b;
  }
  /* Live transcript als WhatsApp (Robert 2026-12-22): alles wat Robert
     zegt rechts groen, alles wat Muis zegt links donker, uitgetypt.
     Eén ballon per beurt die meegroeit, geen losse fragmenten zoals
     "je doen?" van alleen het laatste stukje transcriptie. */
  function toonTranscript() {
    transcriptOpen = true;
    var kaart = $('typKaart');
    if (kaart) kaart.style.display = 'block';
  }
  function liveBubbel(wie, tekst) {
    tekst = String(tekst || '').trim();
    if (!tekst) return;
    toonTranscript();
    var bak = $('chatBerichten');
    if (!bak) return;
    if (!liveBubbels[wie] || !liveBubbels[wie].parentElement) {
      liveBubbels[wie] = document.createElement('div');
      liveBubbels[wie].className = 'bubbel ' + (wie === 'ik' ? 'ik' : 'muis');
      bak.appendChild(liveBubbels[wie]);
    }
    liveBubbels[wie].textContent = tekst;
    bak.scrollTop = bak.scrollHeight;
  }
  function sluitLiveBubbels() { liveBubbels = { ik: null, muis: null }; }
  /* Grote melding direct onder de Bewaar-knop: de status bovenaan de pagina
     is na tikken op Bewaar vaak buiten beeld, dan leek er niets te gebeuren. */
  function melding(t, soort) {
    status(t);
    var el = $('bewaarMelding');
    if (!el) return;
    el.textContent = t;
    el.className = soort || 'bezig';
    try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
  }
  /* Grote melding direct onder de Zet-op-lijst-knop: status en ballonnen
     staan bovenaan de pagina, buiten beeld bij de typkaart, dus tikken
     leek stil niets te doen (Robert 2026-12-22). */
  var bezigTimer = null;
  function wisBezigMelding() {
    lijstActieBezig = false;
    if (bezigTimer) { clearTimeout(bezigTimer); bezigTimer = null; }
    ['lijstMelding', 'typMelding'].forEach(function (id) {
      var el = $(id);
      if (el && el.className === 'bezig') { el.textContent = ''; el.className = ''; el.style.display = 'none'; }
    });
    var st = $('status');
    if (st && /Op lijst zetten|Verwijderen|Verplaatsen/.test(st.textContent)) st.textContent = '';
  }
  function typMelding(t, soort, bron) {
    if (soort === 'bezig') {
      lijstActieBezig = true;
      if (bezigTimer) clearTimeout(bezigTimer);
      bezigTimer = setTimeout(wisBezigMelding, 30000);
    } else wisBezigMelding();
    status(t);
    if (chatOpen && bron !== 'spraak') {
      if (soort !== 'bezig') chatBericht(t.replace(/^✅ /, ''), 'muis');
      return;
    }
    /* Spraak: bevestiging direct onder de Muis-kaart (lijstMelding),
       typen: in het typblok. Pas zichtbaar na een commando. */
    var el = $(bron === 'spraak' ? 'lijstMelding' : 'typMelding');
    if (!el) return;
    el.textContent = t;
    el.className = soort || 'bezig';
    try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
  }
  function zegTekst(tekst) {
    if (chatOpen) return; /* typen is stil (Robert 2026-12-22) */
    try {
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
      var u = new SpeechSynthesisUtterance(tekst);
      u.lang = 'nl-NL'; u.rate = 1; u.volume = 1; /* hardste stand; toestelvolume telt mee */
      var stemmen = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      for (var i = 0; i < stemmen.length; i++) {
        if (/^nl/i.test(stemmen[i].lang) && /female|vrouw|zira|fenna|claire/i.test(stemmen[i].name)) { u.voice = stemmen[i]; break; }
      }
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }
  function zegGedaan() { zegTekst('Gedaan'); }
  /* Bevestiging pas na schrijven + teruglezen (zetOpLijst verifieert):
     groot zichtbaar onder de knop en uitgesproken "Gedaan". Bij spraak
     zegt Gemini zelf "Gedaan" (instructie), dus daar geen dubbele stem. */
  function bevestigLijst(r, uitspreken, bron) {
    wisBezigMelding();
    if (chatOpen || transcriptOpen) {
      chatBericht(r.ok ? 'Gedaan ✓ ' + r.tekst.replace(/^✓ /, '') : r.tekst, 'muis');
      return;
    }
    bel('muisTekst', r.tekst);
    if (r.ok) {
      typMelding('✅ Gedaan: ' + r.tekst, 'ok', bron);
      if (uitspreken) zegGedaan();
    } else {
      typMelding('❌ ' + r.tekst, 'fout', bron);
    }
  }
  /* Getypt product zonder winkel (Robert 2026-12-22): Muis vraagt
     "Bij welke winkel?" met knoppen van zijn winkels; winkelnaam typen
     mag ook, dat is dan het volgende bericht. Stil, geen stem. */
  var wachtProduct = '';
  var bekendeWinkels = [];
  var wachtWinkels = [];
  function haalWinkels() {
    var standaard = STANDAARD_WINKELS.slice();
    var code = (localStorage.getItem(LS_CODE) || '').trim();
    if (!code || !window.AndroidSync) return Promise.resolve(standaard);
    var lezen = syncStap(function () { window.AndroidSync.join(code, '{"stores":[]}'); })
      .then(function (ev) {
        try {
          var data = JSON.parse(ev.payload || '{}');
          var namen = (data.stores || []).filter(function (s) { return !s.deleted && s.name; })
            .map(function (s) { return s.name; });
          STANDAARD_WINKELS.forEach(function (w) {
            if (!namen.some(function (x) { return winkelGelijk(x, w); })) namen.push(w);
          });
          return namen;
        } catch (e) { return standaard; }
      }).catch(function () { return standaard; });
    /* niet eindeloos wachten op sync: na 4 seconden de standaardwinkels */
    return Promise.race([lezen, new Promise(function (res) {
      setTimeout(function () { res(standaard); }, 4000);
    })]);
  }
  function vraagWinkel(product) {
    wachtProduct = product;
    return haalWinkels().then(function (winkels) {
      bekendeWinkels = winkels; wachtWinkels = winkels;
      chatBericht('Bij welke winkel?', 'muis', null, null, winkels.map(function (w) {
        return { tekst: w, actie: function () { zetWachtProduct(w); } };
      }));
    });
  }
  function zetWachtProduct(winkel) {
    /* Alleen bekende winkel; vraag/onbekend nooit als winkelnaam. */
    var echt = matchWinkel(winkel, wachtWinkels.length ? wachtWinkels : bekendeWinkels);
    if (!echt) return Promise.resolve(false);
    winkel = echt;
    var product = wachtProduct;
    wachtProduct = '';
    if (!product) return Promise.resolve();
    return zetOpLijst(product, winkel).then(function (r) {
      bevestigLijst(r, false, 'typen');
    }).catch(function () {
      chatBericht('Niet gelukt. Typ het hieronder.', 'muis');
    });
  }
  function bel(wie, tekst) {
    if (!tekst) return;
    var el = $(wie); el.textContent = tekst; el.parentElement.style.display = 'block';
  }
  var appGeinstalleerdBekend = false;
  function echtGeinstalleerdVroeg() {
    var ua = navigator.userAgent || '';
    if (/;\s*wv\)|WebView|Muse|FBAN|FBAV|Instagram|MicroMessenger|Line\//i.test(ua)) return false;
    if (/iphone|ipad|ipod/i.test(ua)) return window.navigator.standalone === true;
    return window.matchMedia('(display-mode: standalone)').matches && /[?&]bron=beginscherm(?:&|$)/.test(location.search);
  }
  /* Balken weg als Muis geïnstalleerd draait én sleutel+deelcode staan
     (Robert 2026-12-22). Ontbreekt er iets, dan komt instellen vanzelf
     terug; niet geïnstalleerd houdt de installeerbalk. */
  function werkBalkenBij() {
    var instel = $('instelKaart'), installeerKaart = $('installeerKaart');
    if (!instel && !installeerKaart) return;
    var ingesteld = !!(localStorage.getItem(LS_KEY) && localStorage.getItem(LS_CODE));
    var draaitGeinstalleerd = echtGeinstalleerdVroeg();
    document.documentElement.classList.toggle('balken-weg', !!(draaitGeinstalleerd && ingesteld));
    if (instel) {
      instel.style.display = (draaitGeinstalleerd && ingesteld) ? 'none' : '';
      if (!ingesteld) instel.open = true;
    }
    if (installeerKaart)
      installeerKaart.style.display = (draaitGeinstalleerd || appGeinstalleerdBekend) ? 'none' : '';
  }
  function checklist() {
    /* Alleen tonen wat nog ontbreekt (Robert 2026-12-22): staat de sleutel
       al, dan geen sleutelvak; staat de deelcode al, dan geen deelcodevak. */
    var heeftSleutel = !!localStorage.getItem(LS_KEY);
    var heeftCode = !!localStorage.getItem(LS_CODE);
    $('checkSleutel').textContent = (heeftSleutel ? '✓' : '○') + ' Sleutel';
    $('checkCode').textContent = (heeftCode ? '✓' : '○') + ' Deelcode';
    document.documentElement.classList.toggle('heeft-sleutel', heeftSleutel);
    document.documentElement.classList.toggle('heeft-deelcode', heeftCode);
    var sv = $('sleutelVeld'); if (sv) sv.style.display = heeftSleutel ? 'none' : '';
    var dv = $('deelcodeVeld'); if (dv) dv.style.display = heeftCode ? 'none' : '';
    var wisKnop = $('wis');
    if (wisKnop) wisKnop.style.display = (heeftSleutel || heeftCode) ? '' : 'none';
    var uitleg = $('instelUitleg');
    if (uitleg) uitleg.textContent = heeftSleutel && !heeftCode
      ? 'Alleen je deelcode nog invullen.'
      : (!heeftSleutel && heeftCode
        ? 'Alleen je sleutel nog invullen.'
        : 'Alleen invullen wat nog ontbreekt. Bewaard op dit toestel.');
    var pk = $('praatKnop');
    if (pk) { pk.textContent = '🎤 Praat live'; pk.style.display = actief ? 'none' : ''; }
    werkBalkenBij();
  }

  /* --- Shopping List schrijven via sync.js --- */
  var syncWacht = null;
  var syncRij = Promise.resolve();
  window.__syncEvent = function (ev) {
    if (syncWacht) { var w = syncWacht; syncWacht = null; w(ev); }
  };
  /* Sync-stappen strikt achter elkaar: parallelle stappen overschreven
     elkaars wachtende callback, waardoor de eerste nooit antwoord kreeg
     en na 30s timeout gaf terwijl Gedaan al gezegd was (Robert v2.15). */
  function syncStap(actie) {
    var stap = syncRij.then(function () {
      return new Promise(function (resolve, reject) {
        var klaar = false;
        syncWacht = function (ev) { if (!klaar) { klaar = true; resolve(ev); } };
        setTimeout(function () { if (!klaar) { klaar = true; syncWacht = null; reject(new Error('timeout')); } }, 20000);
        try { actie(); } catch (e) { if (!klaar) { klaar = true; syncWacht = null; reject(e); } }
      });
    });
    syncRij = stap.catch(function () {});
    return stap;
  }
  function syncJoinMetRetry(code) {
    return syncStap(function () { window.AndroidSync.join(code, '{"stores":[]}'); })
      .catch(function (e) {
        if (!e || e.message !== 'timeout') throw e;
        return syncStap(function () { window.AndroidSync.join(code, '{"stores":[]}'); });
      });
  }
  function zetOpLijst(product, winkel) {
    lijstActieBezig = true;
    var code = (localStorage.getItem(LS_CODE) || '').trim();
    if (!code) return Promise.resolve({ ok: false, tekst: 'Geen deelcode bewaard. Plak de deelcode één keer in de app; er is niets op de lijst gezet.' });
    return syncJoinMetRetry(code).then(function (ev) {
      if (!ev.payload) throw new Error(ev.message || 'verbinden mislukt');
      var payloadWinkels = [];
      try { payloadWinkels = (JSON.parse(ev.payload).stores || []).filter(function (x) { return !x.deleted && x.name; }).map(function (x) { return x.name; }); } catch (e) {}
      var echt = matchWinkel(winkel, payloadWinkels.concat(bekendeWinkels));
      if (!echt) return { ok: false, onbekendeWinkel: true,
        tekst: 'Die winkel ken ik niet: ' + winkel + '. Er is niets toegevoegd. Kies een bekende winkel.' };
      winkel = echt;
      var r = addToPayload(ev.payload, product, winkel);
      return syncStap(function () { window.AndroidSync.syncNow(r.payload); }).then(function (ev2) {
        if (ev2.payload && payloadHeeft(ev2.payload, r.product, r.winkel))
          /* echt teruglezen van de server voordat er bevestigd wordt */
          return syncStap(function () { window.AndroidSync.join(code, '{"stores":[]}'); }).then(function (evLees) {
            if (evLees.payload && payloadHeeft(evLees.payload, r.product, r.winkel))
              return { ok: true, tekst: '✓ ' + r.product + ' → ' + r.winkel };
            return { ok: false, tekst: 'Schrijven naar Shopping List is niet bevestigd bij teruglezen; er staat mogelijk niets op de lijst.' };
          });
        /* gelijktijdige sync overschreef: één herkansing */
        var basis = ev2.payload || r.payload;
        var r2 = addToPayload(basis, product, winkel, Date.now() + 1);
        return syncStap(function () { window.AndroidSync.syncNow(r2.payload); }).then(function (ev3) {
          if (ev3.payload && payloadHeeft(ev3.payload, r2.product, r2.winkel))
            return { ok: true, tekst: '✓ ' + r2.product + ' → ' + r2.winkel };
          return { ok: false, tekst: 'Schrijven naar Shopping List is niet bevestigd; er staat mogelijk niets op de lijst.' };
        });
      });
    }).catch(function (e) {
      return { ok: false, tekst: 'Schrijven naar Shopping List mislukte (' + e.message + '); er is niets bevestigd op de lijst gezet.' };
    });
  }


  /* --- muisje-wensen: versleuteld naar Muse's brievenbus (v2.9) ---
     Zelfde mailbox/protocol als Shopping List: RSA-OAEP/SHA-256 met
     Muse's publieke sleutel, wensformaat {v,id,at,bron,wens}.
     Alleen Muse kan lezen; privésleutel staat nergens in de app.
     Gemini stuurt alleen door en bouwt/beslist niets. Geen slotjesvak
     (Robert: overbodig): gewoon doorsturen, korte bevestiging. */
  var WENS_BUS = 'https://api.npoint.io/97a26894ec2d51bf5d4a';
  var WENS_PUB = {"kty":"RSA","n":"10Mog5iIXUSUVlUIgKnwCMwT1NM8ybPPNdZc9VjQ4XOXe_65N8wf2v8kus9wYE8_eDmWF0XHDCN-ZcJ2BedwN-iG0iqbsx4R5mZfi_pUiezLEVaBf7N-SJmSj362T_xDnoQvyK6X_6rhdKa9nwXRHSBWRlsMkCTYZjCnotpcXr7952lkpzz9eXevmBJ5jnKTP15LiTTxROOIi7QBIYHMuD3h39xgJjdK2t4KyV--ffSGlpL2P8ddMTTwjtPdjuXipbHXZhdYf02g4rGwSGNhq8k67Jh5vpMeLfY8YZ-3j6TuYUIbz2Muneov3gNQI5D0hKJv7bBsCHz-2oa4Pne9lQ","e":"AQAB"};
  function wensId() {
    var b = new Uint8Array(9); crypto.getRandomValues(b);
    return Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  }
  function wensB64(buf) {
    var bytes = new Uint8Array(buf), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function wensVerstuur(wens) {
    var id = wensId(), at = Date.now();
    var plain = JSON.stringify({ v: 1, id: id, at: at, bron: 'zwevende-muis-web', wens: wens });
    if (!window.crypto || !crypto.subtle) return Promise.reject(new Error('crypto'));
    return crypto.subtle.importKey('jwk', WENS_PUB, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt'])
      .then(function (key) { return crypto.subtle.encrypt({ name: 'RSA-OAEP' }, key, new TextEncoder().encode(plain)); })
      .then(function (ct) {
        var entry = { id: id, at: at, ct: wensB64(ct) };
        function poging(n) {
          return fetch(WENS_BUS + '?t=' + Date.now() + '-' + Math.random(), { cache: 'no-store' })
            .then(function (r) { if (!r.ok) throw new Error('bus'); return r.json(); })
            .then(function (bus) {
              bus = bus && typeof bus === 'object' ? bus : { v: 1, wensen: [], status: [] };
              if (!Array.isArray(bus.wensen)) bus.wensen = [];
              if (!Array.isArray(bus.status)) bus.status = [];
              if (!bus.wensen.some(function (x) { return x.id === id; })) bus.wensen.push(entry);
              bus.wensen = bus.wensen.slice(-50); bus.status = bus.status.slice(-50);
              return fetch(WENS_BUS, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(bus) });
            })
            .then(function (r) { if (!r.ok) throw new Error('bus'); return { id: id, at: at }; })
            .catch(function (e) {
              if (n < 2) return new Promise(function (res) { setTimeout(res, 800 * (n + 1)); }).then(function () { return poging(n + 1); });
              throw e;
            });
        }
        return poging(0);
      });
  }
  /* Directe layout, onthouden op toestel. */
  var LS_LAYOUT = 'zwevende_muis_layout';
  var zmLayout = { muis: 1, tekst: 1, knop: 1, thema: 'donker' };
  try {
    var bewaard = JSON.parse(localStorage.getItem(LS_LAYOUT) || 'null');
    if (bewaard && typeof bewaard === 'object') zmLayout = Object.assign(zmLayout, bewaard);
  } catch (e) {}
  function pasLayoutToe(bewaar) {
    var klem = function (v, lo, hi) { return Math.max(lo, Math.min(hi, Math.round(v * 100) / 100)); };
    zmLayout.muis = klem(Number(zmLayout.muis) || 1, 0.6, 1.5);
    zmLayout.tekst = klem(Number(zmLayout.tekst) || 1, 0.85, 1.35);
    zmLayout.knop = klem(Number(zmLayout.knop) || 1, 0.85, 1.3);
    var r = document.documentElement.style;
    r.setProperty('--zm-muis', zmLayout.muis);
    r.setProperty('--zm-tekst', zmLayout.tekst);
    r.setProperty('--zm-knop', zmLayout.knop);
    if (document.body) document.body.classList.toggle('licht', zmLayout.thema === 'licht');
    if (bewaar) { try { localStorage.setItem(LS_LAYOUT, JSON.stringify(zmLayout)); } catch (e) {} }
  }
  /* Mislukt: rustige donkere kaart met typvak, geen rode balk
     (Robert 2026-12-22: te opzichtig). Gesproken + tekst, nooit stil. */
  function wensMislukt(wens, spreekZelf) {
    status('Niet gelukt. Typ het hieronder.');
    if (chatOpen) { chatBericht('Niet gelukt. Typ het hieronder.', 'muis'); return; }
    var kaart = $('wensKaart');
    if (kaart) {
      $('wensTekst').textContent = 'Niet gelukt. Typ het hieronder.';
      if (wens) $('wensTyp').value = wens;
      kaart.style.display = 'block';
      try { kaart.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
    }
    if (spreekZelf) zegTekst('Niet gelukt, typ het even.');
  }
  function wensGelukt(bron, spreekZelf) {
    if (chatOpen && bron !== 'spraak') { chatBericht('Doorgestuurd naar Muse ✓', 'muis'); return; }
    var kaart = $('wensKaart');
    if (kaart) kaart.style.display = 'none';
    typMelding('✅ Doorgestuurd naar Muse', 'ok', bron === 'spraak' ? 'spraak' : 'typen');
    if (spreekZelf) zegTekst('Doorgestuurd.');
  }
  /* Eén wens afhandelen: layout direct, bouwwens naar brievenbus.
     Geeft Promise<{ok, tekst}>; bevestiging hier, nooit nep. */
  function verwerkWens(wens, bron, spreekZelf) {
    var lay = layoutWens(wens);
    if (lay) {
      if (lay.soort === 'normaal') zmLayout = { muis: 1, tekst: 1, knop: 1, thema: 'donker' };
      else if (lay.soort === 'thema') zmLayout.thema = lay.waarde;
      else zmLayout[lay.soort] = (Number(zmLayout[lay.soort]) || 1) + lay.delta;
      pasLayoutToe(true);
      var kaart = $('wensKaart');
      if (kaart) kaart.style.display = 'none';
      typMelding('✅ Gedaan: ' + lay.label, 'ok', bron === 'spraak' ? 'spraak' : 'typen');
      if (spreekZelf) zegGedaan();
      return Promise.resolve({ ok: true, tekst: 'Gedaan: ' + lay.label });
    }
    return wensVerstuur(wens).then(function () {
      wensGelukt(bron, spreekZelf);
      return { ok: true, tekst: 'Doorgestuurd naar Muse' };
    }).catch(function () {
      wensMislukt(wens, spreekZelf);
      return { ok: false, tekst: 'Niet gelukt, typ het even.' };
    });
  }

  /* --- spraakgestuurd zoeken op internet (v2.9, Robert 2026-12-22) ---
     Route: Gemini Live roept zoek_internet aan; de app zoekt via de
     Gemini REST-API met Google Search-grounding en Roberts eigen sleutel
     (alleen op dit toestel). Antwoord kort in donkere kaart + bronlink,
     gesproken voorgelezen. Nooit feiten verzinnen: alleen wat de
     grounding teruggeeft. Lukt dat niet, dan eerlijke melding +
     Google-zoeklink in de kaart en typvak, geen nep-antwoord. */
  /* Huidige modellen (december 2026). Oude namen waren de oorzaak:
     gemini-2.0-flash heeft limiet 0 en 2.5-flash routeert door, terwijl
     gratis Google Search-grounding alleen nog op gemini-2.5-flash-lite
     zit. Daarom: eerst echt zoeken op 2.5-flash-lite, daarna huidige
     gratis modellen zonder grounding voor algemene vragen. */
  var ZOEK_ROUTES = [
    { model: 'gemini-2.5-flash-lite', grounding: true },
    { model: 'gemini-3.8-flash', grounding: false },
    { model: 'gemini-4-hydrogen', grounding: false },
    { model: 'gemini-3.5-flash-lite', grounding: false },
    { model: 'gemini-2.5-flash-lite', grounding: false }
  ];
  function zoekKaart(titel, tekst, bronTekst, url) {
    if (chatOpen || transcriptOpen) {
      chatBericht(tekst + (bronTekst ? '\n' + bronTekst : ''), 'muis', url ? 'Openen' : null, url || null);
      return;
    }
    var kaart = $('zoekKaart');
    if (!kaart) return;
    $('zoekTitel').textContent = titel;
    $('zoekTekst').textContent = tekst;
    $('zoekBron').textContent = bronTekst || '';
    var open = $('zoekOpen');
    open.href = url || '#';
    open.style.display = url ? '' : 'none';
    kaart.style.display = 'block';
    try { kaart.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
  }
  /* Eén eerlijke foutballon/kaart. Geen Google-link als antwoord, geen
     tweede "typ het even"-ballon en geen typkaart eroverheen. */
  function zoekMislukt(vraag, spreekZelf, fout) {
    var reden = zoekFoutTekst(fout);
    zoekKaart(cap(vraag) || 'Vraag', reden, '', '');
    status(reden);
    if (spreekZelf) zegTekst(reden);
    return reden;
  }
  function zoekInternet(vraag, bron, spreekZelf) {
    vraag = schoonZoekVraag(vraag);
    if (!vraag) {
      var leeg = zoekMislukt('', spreekZelf, new Error('Geen vraag gehoord.'));
      return Promise.resolve({ ok: false, tekst: leeg });
    }
    var key = String(localStorage.getItem(LS_KEY) || '').trim().replace(/^["']|["']$/g, '');
    status('Zoeken…');
    if (!key) {
      var geen = zoekMislukt(vraag, spreekZelf, new Error('geen sleutel'));
      return Promise.resolve({ ok: false, tekst: geen });
    }
    var prompt = 'Antwoord in het Nederlands, kort en feitelijk, in maximaal 4 zinnen. ' +
      'Gebruik zoekresultaten als die er zijn, anders algemene kennis. Verzin niets; ' +
      'weet je het niet zeker, zeg dat. Vraag: ' + vraag;
    function eenPoging(route, sleutelAlsQuery) {
      var ctrl = ('AbortController' in window) ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 20000) : null;
      var body = {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 600 }
      };
      if (route.grounding) body.tools = [{ google_search: {} }];
      var url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
        encodeURIComponent(route.model) + ':generateContent' +
        (sleutelAlsQuery ? '?key=' + encodeURIComponent(key) : '');
      var headers = { 'Content-Type': 'application/json' };
      if (!sleutelAlsQuery) headers['x-goog-api-key'] = key;
      return fetch(url, {
        method: 'POST', headers: headers,
        signal: ctrl ? ctrl.signal : undefined,
        body: JSON.stringify(body)
      }).then(function (r) {
        return r.text().then(function (tekst) {
          var json = null;
          try { json = tekst ? JSON.parse(tekst) : null; } catch (e) {}
          if (!r.ok) {
            var apiFout = (json && json.error) || {};
            var err = new Error(apiFout.message || ('HTTP ' + r.status));
            err.status = r.status;
            err.apiStatus = apiFout.status || '';
            throw err;
          }
          var uit = parseZoekAntwoord(json);
          if (!uit) {
            var blok = json && json.promptFeedback && json.promptFeedback.blockReason;
            throw new Error(blok ? 'Gemini blokkeerde het antwoord (' + blok + ').' : 'Gemini gaf een leeg antwoord.');
          }
          uit.metGrounding = route.grounding;
          uit.model = route.model;
          return uit;
        });
      }).catch(function (e) {
        if (e && e.name === 'AbortError') e = new Error('timeout');
        throw e;
      }).then(function (uit) {
        if (timer) clearTimeout(timer);
        return uit;
      }, function (e) {
        if (timer) clearTimeout(timer);
        throw e;
      });
    }
    var laatsteFout = null;
    function poging(i) {
      if (i >= ZOEK_ROUTES.length) return Promise.reject(laatsteFout || new Error('zoeken'));
      return eenPoging(ZOEK_ROUTES[i], false).catch(function (e) {
        laatsteFout = e;
        /* Sleutel/header-probleem: één keer dezelfde route met sleutel in
           de query, zoals de Live-verbinding hem ook gebruikt. Daarna
           stoppen bij echte sleutelweigering in plaats van 5x dezelfde
           fout en dubbele ballonnen. */
        if (i === 0 && e && (e.status === 400 || e.status === 401 || e.status === 403)) {
          return eenPoging(ZOEK_ROUTES[i], true).catch(function (e2) {
            laatsteFout = e2;
            if (e2 && (e2.status === 400 || e2.status === 401 || e2.status === 403))
              return Promise.reject(e2);
            return poging(i + 1);
          });
        }
        return poging(i + 1);
      });
    }
    return poging(0).then(function (uit) {
      var bron = uit.bronnen[0];
      zoekKaart(cap(vraag), uit.tekst,
        bron ? 'Bron: ' + bron.titel
          : (uit.metGrounding ? 'Bron: Google Search via Gemini' : 'Antwoord van Gemini, geen internetbron'),
        bron ? bron.url : '');
      status('');
      if (spreekZelf) zegTekst(uit.tekst);
      return { ok: true, tekst: uit.tekst };
    }).catch(function (e) {
      var reden = zoekMislukt(vraag, spreekZelf, e);
      return { ok: false, tekst: reden };
    });
  }

  /* --- alles erin: bel, WhatsApp, vandaag, lijst, aanbiedingen --- */
  var LS_CONTACTEN = 'zwevende_muis_contacten';
  var contactWacht = null; /* {soort:'bel'|'whatsapp', naam, tekst} */
  function contacten() {
    try { return JSON.parse(localStorage.getItem(LS_CONTACTEN) || '{}') || {}; } catch (e) { return {}; }
  }
  function contactNummer(naam) {
    var c = contacten();
    return schoonNummer(c[norm(naam)] || '');
  }
  function actieKaart(titel, tekst, knopTekst, url, toonContactVeld) {
    if ((chatOpen || transcriptOpen) && !toonContactVeld) {
      chatBericht(tekst, 'muis', knopTekst, url);
      return;
    }
    var kaart = $('actieKaart');
    if (!kaart) return;
    $('actieTitel').textContent = titel;
    $('actieTekst').textContent = tekst;
    $('contactVeld').style.display = toonContactVeld ? 'block' : 'none';
    var open = $('actieOpen');
    open.textContent = knopTekst || 'Openen';
    open.href = url || '#';
    open.style.display = url ? '' : 'none';
    kaart.style.display = 'block';
    try { kaart.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
  }
  function belKlaar(naam, spreekZelf) {
    naam = cap(naam);
    var nummer = contactNummer(naam);
    if (!nummer) {
      contactWacht = { soort: 'bel', naam: naam, tekst: '' };
      actieKaart('Bel ' + naam, 'Nummer van ' + naam + ' ken ik nog niet. Vul het één keer in; het blijft alleen op dit toestel.', '', '', true);
      if (spreekZelf) zegTekst('Nummer van ' + naam + ' ken ik nog niet. Vul het één keer in.');
      return Promise.resolve({ ok: false, tekst: 'Nummer van ' + naam + ' ken ik nog niet. Vul het één keer in.' });
    }
    actieKaart('Bel ' + naam, 'Klaar om te bellen. Tik zelf op Bellen.', '📞 Bellen', 'tel:' + nummer, false);
    if (spreekZelf) zegTekst('Klaar om ' + naam + ' te bellen. Tik zelf op Bellen.');
    return Promise.resolve({ ok: true, tekst: 'Klaar om ' + naam + ' te bellen. Tik zelf op Bellen.' });
  }
  function whatsappKlaar(naam, tekst, spreekZelf) {
    naam = cap(naam);
    var nummer = contactNummer(naam);
    if (!nummer) {
      contactWacht = { soort: 'whatsapp', naam: naam, tekst: tekst };
      actieKaart('WhatsApp naar ' + naam, 'Nummer van ' + naam + ' ken ik nog niet. Vul het één keer in; het blijft alleen op dit toestel.', '', '', true);
      if (spreekZelf) zegTekst('Nummer van ' + naam + ' ken ik nog niet. Vul het één keer in.');
      return Promise.resolve({ ok: false, tekst: 'Nummer van ' + naam + ' ken ik nog niet. Vul het één keer in.' });
    }
    var intl = nummer.replace(/^\+/, '').replace(/^0/, '31');
    var url = 'https://wa.me/' + intl + '?text=' + encodeURIComponent(tekst);
    actieKaart('WhatsApp naar ' + naam, tekst + '\nTik zelf op verzenden in WhatsApp.', '💬 Open WhatsApp', url, false);
    if (spreekZelf) zegTekst('WhatsApp naar ' + naam + ' staat klaar. Tik zelf op verzenden.');
    return Promise.resolve({ ok: true, tekst: 'WhatsApp naar ' + naam + ' staat klaar. Tik zelf op verzenden.' });
  }
  function leesLijst(winkel, spreekZelf) {
    var code = (localStorage.getItem(LS_CODE) || '').trim();
    var winkelNaam = canonWinkel(winkel);
    if (!code) {
      actieKaart('Lijst ' + winkelNaam, 'Geen deelcode bewaard, dus ik kan de lijst niet lezen.', '', '', false);
      if (spreekZelf) zegTekst('Geen deelcode bewaard, dus ik kan de lijst niet lezen.');
      return Promise.resolve({ ok: false, tekst: 'Geen deelcode bewaard, dus ik kan de lijst niet lezen.' });
    }
    status('Lijst lezen…');
    return syncStap(function () { window.AndroidSync.join(code, '{"stores":[]}'); }).then(function (ev) {
      var data = {};
      try { data = JSON.parse(ev.payload || '{}'); } catch (e) {}
      var store = (data.stores || []).filter(function (s) {
        return !s.deleted && norm(s.name) === norm(winkelNaam);
      })[0];
      var items = store ? (store.items || []).filter(function (it) { return !it.deleted && !it.done; }) : [];
      var tekst = items.length
        ? 'Bij ' + winkelNaam + ' staat: ' + items.map(function (it) { return it.name; }).join(', ') + '.'
        : 'Bij ' + winkelNaam + ' staat niets op de lijst.';
      actieKaart('Lijst ' + winkelNaam, tekst, '', '', false);
      status('');
      if (spreekZelf) zegTekst(tekst);
      return { ok: true, tekst: tekst };
    }).catch(function () {
      actieKaart('Lijst ' + winkelNaam, 'Niet gelukt. Typ het hieronder.', '', '', false);
      wensMislukt('wat staat er bij ' + winkel, spreekZelf);
      return { ok: false, tekst: 'Niet gelukt, typ het even.' };
    });
  }
  function aanbiedingen(winkel, spreekZelf) {
    /* Echte folderdata van Shopping List is vanuit deze webapp niet
       bereikbaar; eerlijke route is zoeken met bron, niets verzinnen. */
    return zoekInternet('aanbiedingen ' + winkel + ' deze week folder', 'spraak', spreekZelf).then(function (r) {
      if (r.ok && !chatOpen) {
        var bron = $('zoekBron');
        if (bron) bron.textContent += ' · Gezocht op internet, geen folderdata uit Shopping List.';
        $('zoekTitel').textContent = 'Aanbiedingen ' + cap(winkel);
      }
      return r;
    });
  }
  function vandaag(spreekZelf) {
    var agenda = 'Je agenda kan ik in deze webapp niet lezen; die staat in de Muse-app.';
    return zoekInternet('weer Enschede vandaag temperatuur kans op regen wind', 'spraak', false).then(function (r) {
      var tekst = agenda + (r.ok ? ' Weer in Enschede: ' + r.tekst : ' Het weer zoeken lukte niet.');
      if (r.ok && chatOpen) {
        chatBericht(agenda, 'muis');
      } else if (r.ok) {
        $('zoekTitel').textContent = 'Vandaag';
        $('zoekTekst').textContent = tekst;
      } else {
        actieKaart('Vandaag', tekst, '', '', false);
      }
      if (spreekZelf) zegTekst(tekst);
      return { ok: r.ok, tekst: tekst };
    });
  }
  function verwijderVanLijst(product, winkel, spreekZelf) {
    var code = (localStorage.getItem(LS_CODE) || '').trim();
    if (!code) {
      var geen = 'Geen deelcode bewaard, dus ik kan niets van de lijst halen.';
      if (chatOpen) chatBericht(geen, 'muis'); else actieKaart('Verwijderen', geen, '', '', false);
      if (spreekZelf) zegTekst(geen);
      return Promise.resolve({ ok: false, tekst: geen });
    }
    return syncStap(function () { window.AndroidSync.join(code, '{"stores":[]}'); }).then(function (ev) {
      var r = verwijderUitPayload(ev.payload, product, winkel);
      if (!r.gevonden.length) {
        var niet = cap(product) + ' staat niet op de lijst' + (winkel ? ' bij ' + canonWinkel(winkel) : '') + '.';
        if (chatOpen) chatBericht(niet, 'muis'); else typMelding(niet, 'letop', spreekZelf ? 'typen' : 'spraak');
        if (spreekZelf) zegTekst(niet);
        return { ok: false, tekst: niet };
      }
      return syncStap(function () { window.AndroidSync.syncNow(r.payload); }).then(function () {
        return syncStap(function () { window.AndroidSync.join(code, '{"stores":[]}'); }).then(function (evLees) {
          wisBezigMelding();
          var weg = r.gevonden.every(function (g) { return !payloadHeeft(evLees.payload, g.product, g.winkel); });
          var tekst = weg
            ? 'Verwijderd: ' + r.gevonden.map(function (g) { return g.product + ' (' + g.winkel + ')'; }).join(', ')
            : 'Verwijderen is niet bevestigd bij teruglezen.';
          if (chatOpen) chatBericht(weg ? 'Gedaan ✓ ' + tekst : tekst, 'muis');
          else typMelding((weg ? '✅ ' : '❌ ') + tekst, weg ? 'ok' : 'fout', spreekZelf ? 'typen' : 'spraak');
          if (spreekZelf) zegTekst(weg ? 'Gedaan' : tekst);
          return { ok: weg, tekst: tekst };
        });
      });
    }).catch(function () {
      wisBezigMelding();
      var fout = 'Niet gelukt. Typ het hieronder.';
      if (chatOpen) chatBericht(fout, 'muis');
      if (spreekZelf) zegTekst('Niet gelukt, typ het even.');
      return { ok: false, tekst: fout };
    });
  }
  function verplaatsVanLijst(product, van, naar, spreekZelf) {
    var code = (localStorage.getItem(LS_CODE) || '').trim();
    if (!product || !naar) {
      var vraag = !product ? 'Welk product moet ik verplaatsen, en naar welke winkel?'
        : 'Naar welke winkel moet ' + product + '?';
      if (chatOpen || transcriptOpen) chatBericht(vraag, 'muis');
      else typMelding(vraag, 'letop', 'spraak');
      if (spreekZelf) zegTekst(vraag);
      return Promise.resolve({ ok: false, tekst: vraag });
    }
    var doel = matchWinkel(naar, bekendeWinkels);
    if (!doel) {
      var onbekend = 'Die winkel ken ik niet: ' + naar + '. Er is niets verplaatst.';
      if (chatOpen || transcriptOpen) chatBericht(onbekend, 'muis');
      if (spreekZelf) zegTekst(onbekend);
      return Promise.resolve({ ok: false, tekst: onbekend });
    }
    if (!code) {
      var geen = 'Geen deelcode bewaard, dus ik kan niets verplaatsen.';
      if (chatOpen || transcriptOpen) chatBericht(geen, 'muis');
      if (spreekZelf) zegTekst(geen);
      return Promise.resolve({ ok: false, tekst: geen });
    }
    typMelding('⏳ Verplaatsen…', 'bezig', spreekZelf ? 'typen' : 'spraak');
    return syncStap(function () { window.AndroidSync.join(code, '{"stores":[]}'); }).then(function (ev) {
      var r = verplaatsInPayload(ev.payload, product, van, doel);
      if (!r.gevonden) {
        wisBezigMelding();
        var niet = cap(product) + ' staat niet op de lijst' + (van ? ' bij ' + canonWinkel(van) : '') + '.';
        if (chatOpen || transcriptOpen) chatBericht(niet, 'muis');
        if (spreekZelf) zegTekst(niet);
        return { ok: false, tekst: niet };
      }
      return syncStap(function () { window.AndroidSync.syncNow(r.payload); }).then(function () {
        return syncStap(function () { window.AndroidSync.join(code, '{"stores":[]}'); }).then(function (evLees) {
          wisBezigMelding();
          var ok = payloadHeeft(evLees.payload, r.gevonden.product, r.gevonden.naar) &&
            !payloadHeeft(evLees.payload, r.gevonden.product, r.gevonden.van);
          var tekst = ok ? 'Verplaatst: ' + r.gevonden.product + ' van ' + r.gevonden.van + ' naar ' + r.gevonden.naar
            : 'Verplaatsen is niet bevestigd bij teruglezen.';
          if (chatOpen || transcriptOpen) chatBericht(ok ? 'Gedaan ✓ ' + tekst : tekst, 'muis');
          else typMelding((ok ? '✅ ' : '❌ ') + tekst, ok ? 'ok' : 'fout', spreekZelf ? 'typen' : 'spraak');
          if (spreekZelf) zegTekst(ok ? 'Gedaan' : tekst);
          return { ok: ok, tekst: tekst };
        });
      });
    }).catch(function () {
      wisBezigMelding();
      var fout = 'Verplaatsen lukte niet. Er is niets bevestigd.';
      if (chatOpen || transcriptOpen) chatBericht(fout, 'muis');
      if (spreekZelf) zegTekst(fout);
      return { ok: false, tekst: fout };
    });
  }
  /* Eén ingang voor alle commando's, spraak en typen. */
  function verwerkCommando(tekst, spreekZelf) {
    if (isVraagTekst(tekst)) return null;
    var verpl = parseVerplaats(tekst);
    if (verpl) return verplaatsVanLijst(verpl.product, verpl.van, verpl.naar, spreekZelf);
    var verw = parseVerwijder(tekst);
    if (verw) return verwijderVanLijst(verw.product, verw.winkel, spreekZelf);
    var naam;
    if ((naam = parseBel(tekst))) return belKlaar(naam, spreekZelf);
    var wa = parseWhatsApp(tekst);
    if (wa) return whatsappKlaar(wa.naam, wa.tekst, spreekZelf);
    if (parseVandaag(tekst)) return vandaag(spreekZelf);
    var aanb = parseAanbieding(tekst);
    if (aanb) return aanbiedingen(aanb, spreekZelf);
    var lijst = parseLijst(tekst);
    if (lijst) return leesLijst(lijst, spreekZelf);
    var zoek = parseZoek(tekst);
    if (zoek) return zoekInternet(zoek, 'typen', spreekZelf);
    return null;
  }

  /* --- instellingen --- */
  function sleutelSync(code) {
    if (!code || !window.MuisSleutelSync) return Promise.resolve(null);
    return window.MuisSleutelSync.sync(code,
      localStorage.getItem(LS_KEY) || '',
      Number(localStorage.getItem(LS_KEY_TS)) || 0).then(function (r) {
      if (r.key) {
        localStorage.setItem(LS_KEY, r.key);
        if (r.ts) localStorage.setItem(LS_KEY_TS, String(r.ts));
      }
      checklist();
      return r;
    });
  }
  function bewaar() {
    /* Elke tik geeft direct zichtbare terugkoppeling onder de knop,
       ook als er iets ontbreekt: nooit stil niets doen. */
    melding('⏳ Bewaren…', 'bezig');
    var knop = $('bewaar');
    if (knop) knop.disabled = true;
    var herstelKnop = function () { if (knop) knop.disabled = false; };
    var key = $('sleutel').value.trim(), code = $('deelcode').value.trim();
    var hadKey = (localStorage.getItem(LS_KEY) || '').trim();
    var hadCode = (localStorage.getItem(LS_CODE) || '').trim();
    if (!key && !code && !hadKey && !hadCode) {
      melding('⚠️ Sleutel en deelcode ontbreken nog: plak eerst je Gemini-sleutel en je Shopping List-deelcode hierboven en tik dan op Bewaar.', 'letop');
      herstelKnop();
      return;
    }
    try {
      if (key) {
        localStorage.setItem(LS_KEY, key);
        localStorage.setItem(LS_KEY_TS, String(Date.now()));
        if (localStorage.getItem(LS_KEY) !== key) throw new Error('teruglezen mislukt');
      }
      if (code) {
        localStorage.setItem(LS_CODE, code);
        if (localStorage.getItem(LS_CODE) !== code) throw new Error('teruglezen mislukt');
      }
    } catch (e) {
      melding('❌ Opslaan op dit toestel lukte niet. De browser blokkeert opslag (privémodus?). Open Muis in Chrome en probeer opnieuw.', 'fout');
      herstelKnop();
      return;
    }
    $('sleutel').value = ''; $('deelcode').value = '';
    checklist();
    var opgeslagen = key ? 'Sleutel opgeslagen op dit toestel ✓'
      : (hadKey ? 'Sleutel staat op dit toestel ✓' : 'Deelcode opgeslagen op dit toestel ✓');
    var gebruikCode = code || hadCode;
    if (!gebruikCode) {
      melding('⚠️ Deelcode ontbreekt nog — plak eerst je Shopping List-deelcode hierboven en tik dan op Bewaar. ' +
        opgeslagen + ' Zonder deelcode kan Muis niets op je lijst zetten.', 'letop');
      herstelKnop();
      return;
    }
    if (!key && !hadKey) {
      melding('⏳ Deelcode controleren… Is er al een sleutel versleuteld bewaard, dan haal ik die op; anders meld ik dat de sleutel ontbreekt.', 'bezig');
    } else {
      melding('⏳ ' + opgeslagen + ' Nu deelcode controleren en sleutel versleuteld synchroniseren…', 'bezig');
    }
    var klaar = function () { checklist(); herstelKnop(); };
    syncStap(function () { window.AndroidSync.join(gebruikCode, '{"stores":[]}'); }).then(function (ev) {
      if (!ev.payload) {
        melding('❌ Deelcode niet verbonden: ' + (ev.message || 'onbekend') + '. ' +
          (key || hadKey ? 'Je sleutel is wel op dit toestel opgeslagen. ' : '') +
          'Controleer de deelcode en tik opnieuw op Bewaar.', 'fout');
        return null;
      }
      return sleutelSync(gebruikCode).then(function (r) {
        if (r && r.actie === 'opgehaald')
          melding('✅ Gelukt: Gemini-sleutel opgehaald en op dit toestel opgeslagen ✓ Verbonden met je Shopping List ✓', 'ok');
        else if (r && r.actie === 'gepusht')
          melding('✅ Sleutel opgeslagen op dit toestel ✓ Versleuteld gesynchroniseerd ✓ Verbonden met je Shopping List ✓', 'ok');
        else if (r && r.key)
          melding('✅ Sleutel opgeslagen op dit toestel ✓ Verbonden met je Shopping List ✓ Alles staat klaar.', 'ok');
        else
          melding('⚠️ Gemini-sleutel ontbreekt nog — plak eerst je Gemini-sleutel hierboven en tik dan op Bewaar. Deelcode is wel opgeslagen en verbonden met je Shopping List ✓', 'letop');
      }).catch(function () {
        melding('⚠️ ' + opgeslagen + ' Verbonden met je Shopping List ✓ Maar sleutel synchroniseren lukte niet (internet?). Tik nog een keer op Bewaar.', 'letop');
      });
    }).catch(function () {
      melding('❌ Deelcode controleren lukte niet (internet?). ' + opgeslagen + ' Tik nog een keer op Bewaar.', 'fout');
    }).then(klaar, klaar);
  }
  function wis() {
    localStorage.removeItem(LS_KEY); localStorage.removeItem(LS_CODE);
    localStorage.removeItem(LS_KEY_TS);
    if (window.AndroidSync) window.AndroidSync.stop();
    checklist(); melding('Sleutel en deelcode gewist van dit toestel. Versleutelde kopie blijft bestaan; deelcode opnieuw invoeren haalt de sleutel terug.', 'letop');
  }

  /* --- Gemini Live --- */
  function setupJson(model, niveau) {
    var setup = { model: model, generationConfig: { responseModalities: ['AUDIO'],
      speechConfig: { languageCode: 'nl-NL',
        voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } } } } };
    if (niveau >= 1) {
      var extraWinkels = bekendeWinkels.filter(function (w) {
        return !STANDAARD_WINKELS.some(function (x) { return winkelGelijk(x, w); });
      });
      setup.systemInstruction = { parts: [{ text: INSTRUCTIE +
        (extraWinkels.length ? ' Roberts eigen winkels zijn ook: ' + extraWinkels.join(', ') + '.' : '') }] };
      setup.inputAudioTranscription = {}; setup.outputAudioTranscription = {};
      setup.tools = [{ functionDeclarations: [{ name: 'muisje_wens',
        description: 'Stuur een privé-wens van Robert aan Muse over de app zelf door, alleen als Robert begint met het woord muisje. De app versleutelt en verstuurt; bevestig zelf niets.',
        parameters: { type: 'OBJECT', properties: {
          wens: { type: 'STRING', description: 'De wens zonder het woord muisje, bijvoorbeeld: maak de knoppen groter' } },
          required: ['wens'] } },
        { name: 'zet_op_lijst',
        description: 'Zet een product echt op Roberts Shopping List. Bij zet <product> bij <winkel> met bekende winkel; bij zet <product> in de lijst zonder winkel alleen product, de app vraagt dan de winkel. Nooit bij een vraag zoals Hoe zet ik... Bevestig pas na het resultaat.',
        parameters: { type: 'OBJECT', properties: {
          product: { type: 'STRING', description: 'Het product, bijvoorbeeld pindakaas' },
          winkel: { type: 'STRING', description: 'Bekende winkel, bijvoorbeeld Aldi, Lidl of Sam\'s Toko. Leeg laten als Robert geen winkel noemt.' } },
          required: ['product'] } },
        { name: 'verwijder_van_lijst',
        description: 'Verwijder een product echt van Roberts Shopping List. Alleen bij verwijder/haal <product> eventueel bij <winkel>.',
        parameters: { type: 'OBJECT', properties: {
          product: { type: 'STRING' }, winkel: { type: 'STRING', description: 'Bekende winkel of leeg' } },
          required: ['product'] } },
        { name: 'verplaats_op_lijst',
        description: 'Verplaats een product echt op Roberts Shopping List naar een andere bekende winkel.',
        parameters: { type: 'OBJECT', properties: {
          product: { type: 'STRING' }, van: { type: 'STRING', description: 'Huidige winkel of leeg' },
          naar: { type: 'STRING', description: 'Bekende doelwinkel' } },
          required: ['product', 'naar'] } },
        { name: 'zoek_internet',
        description: 'Zoek op internet naar actuele informatie, bijvoorbeeld openingstijden, prijzen of nieuws. Alleen als Robert zegt "zoek ..." of een vraag stelt die internet nodig heeft. Verzin zelf nooit feiten; lees alleen het functieresultaat kort voor.',
        parameters: { type: 'OBJECT', properties: {
          vraag: { type: 'STRING', description: 'De zoekvraag, bijvoorbeeld: openingstijden Action Enschede' } },
          required: ['vraag'] } },
        { name: 'bel_contact', description: 'Zet een telefoongesprek klaar; Robert tikt zelf op bellen. Alleen bij "bel <naam>".',
          parameters: { type: 'OBJECT', properties: { naam: { type: 'STRING' } }, required: ['naam'] } },
        { name: 'whatsapp_bericht', description: 'Zet een WhatsApp-bericht klaar; Robert tikt zelf op verzenden.',
          parameters: { type: 'OBJECT', properties: { naam: { type: 'STRING' }, tekst: { type: 'STRING' } }, required: ['naam', 'tekst'] } },
        { name: 'lees_lijst', description: 'Lees de Shopping List artikelen van een winkel voor.',
          parameters: { type: 'OBJECT', properties: { winkel: { type: 'STRING' } }, required: ['winkel'] } },
        { name: 'aanbiedingen', description: 'Zoek aanbiedingen van een winkel deze week.',
          parameters: { type: 'OBJECT', properties: { winkel: { type: 'STRING' } }, required: ['winkel'] } },
        { name: 'vandaag', description: 'Wat heb ik vandaag: agenda eerlijk melden en weer Enschede zoeken.',
          parameters: { type: 'OBJECT', properties: {} } }] }];
    }
    if (niveau === 2) setup.realtimeInputConfig = { automaticActivityDetection: {
      disabled: false, startOfSpeechSensitivity: 'START_SENSITIVITY_HIGH',
      endOfSpeechSensitivity: 'END_SENSITIVITY_LOW', prefixPaddingMs: 600, silenceDurationMs: 1600 } };
    return JSON.stringify({ setup: setup });
  }
  var LADDER = [];
  MODELLEN.forEach(function (m) { [2, 1, 0].forEach(function (n) { LADDER.push([m, n]); }); });

  function b64(bytes) {
    var bin = '', CH = 8192;
    for (var i = 0; i < bytes.length; i += CH)
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(bin);
  }
  function speelPcm(b64data) {
    var bin = atob(b64data), n = bin.length >> 1;
    var buf = playCtx.createBuffer(1, n, 24000), ch = buf.getChannelData(0);
    for (var i = 0; i < n; i++) {
      var v = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8);
      ch[i] = uitvoerVolume((v > 32767 ? v - 65536 : v) / 32768);
    }
    var src = playCtx.createBufferSource(); src.buffer = buf; src.connect(playCtx.destination);
    var start = Math.max(playCtx.currentTime + 0.03, playNext);
    src.start(start); playNext = start + buf.duration; playingUntil = playNext;
  }
  var huidigeGain = 2;
  function stuurAudio(floats, rate) {
    if (!ws || ws.readyState !== 1 || !setupKlaar) return;
    /* Echo-poort kort houden, zodat "stop" ook tijdens haar antwoord
       erdoor komt; echo-onderdrukking doet het zware werk. */
    if (playCtx && playCtx.currentTime < playingUntil + 0.12) return;
    var ratio = rate / 16000, outLen = Math.floor(floats.length / ratio);
    var som = 0;
    for (var j = 0; j < floats.length; j++) som += floats[j] * floats[j];
    var rms = Math.sqrt(som / Math.max(1, floats.length));
    huidigeGain = micGain(rms, huidigeGain);
    var pcm = new Uint8Array(outLen * 2), piek = 0;
    for (var i = 0; i < outLen; i++) {
      var v = floats[Math.floor(i * ratio)] || 0;
      piek = Math.max(piek, Math.abs(v));
      var s = Math.max(-1, Math.min(1, versterk(v, huidigeGain))) * 32767;
      pcm[i * 2] = s & 255; pcm[i * 2 + 1] = (s >> 8) & 255;
    }
    if (piek > 0.004) laatsteSpraak = Date.now();
    ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64(pcm), mimeType: 'audio/pcm;rate=16000' } } }));
  }
  function clientTekst(tekst) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ clientContent: {
      turns: [{ role: 'user', parts: [{ text: tekst }] }], turnComplete: true } }));
  }
  function verwerkBericht(msg) {
    if (msg.setupComplete || msg.setup_complete) {
      setupKlaar = true; status(''); laatsteSpraak = Date.now();
      toonTranscript();
      if (!greeted) {
        greeted = true;
        /* Pauze voor begroeting (Robert 2026-12-22): niet gelijk praten
           zodra de app opent. */
        if (begroetingTimer) clearTimeout(begroetingTimer);
        begroetingTimer = setTimeout(function () {
          begroetingTimer = null;
          if (actief && setupKlaar)
            clientTekst('Begroet Robert exact met: Hallo Robert, wat kan ik voor je doen?');
        }, BEGROETING_PAUZE_MS);
      }
      return;
    }
    if (msg.toolCall && msg.toolCall.functionCalls) {
      msg.toolCall.functionCalls.forEach(function (fc) {
        var args = fc.args || {};
        if (fc.name === 'muisje_wens') {
          var wens = String(args.wens || '').trim();
          wensSleutel = norm(wens);
          if (!wens) { wensMislukt('', true); }
          verwerkWens(wens, 'spraak', true).then(function (r) {
            if (ws && ws.readyState === 1) ws.send(JSON.stringify({ toolResponse: { functionResponses: [
              { id: fc.id, name: fc.name, response: { output: r.tekst + ' De app heeft zelf bevestigd; zeg hier niets meer over.' } }] } }));
          });
          return;
        }
        if (fc.name === 'zoek_internet') {
          var vraag = String(args.vraag || '').trim();
          zoekSleutel = norm(vraag);
          zoekInternet(vraag, 'spraak', false).then(function (r) {
            if (ws && ws.readyState === 1) ws.send(JSON.stringify({ toolResponse: { functionResponses: [
              { id: fc.id, name: fc.name, response: { output: r.ok
                ? 'Lees dit kort voor aan Robert en niets anders: ' + r.tekst
                : 'Zeg exact dit tegen Robert en niets anders: ' + r.tekst } }] } }));
          });
          return;
        }
        if (['bel_contact', 'whatsapp_bericht', 'lees_lijst', 'aanbiedingen', 'vandaag'].indexOf(fc.name) >= 0) {
          var belofte =
            fc.name === 'bel_contact' ? belKlaar(args.naam || '', false) :
            fc.name === 'whatsapp_bericht' ? whatsappKlaar(args.naam || '', args.tekst || '', false) :
            fc.name === 'lees_lijst' ? leesLijst(args.winkel || '', false) :
            fc.name === 'aanbiedingen' ? aanbiedingen(args.winkel || '', false) :
            vandaag(false);
          belofte.then(function (r) {
            if (ws && ws.readyState === 1) ws.send(JSON.stringify({ toolResponse: { functionResponses: [
              { id: fc.id, name: fc.name, response: { output: 'Lees dit kort voor aan Robert en niets anders: ' + r.tekst } }] } }));
          });
          return;
        }
        if (fc.name === 'verwijder_van_lijst' || fc.name === 'verplaats_op_lijst') {
          toolSleutel = fc.name + '|' + norm(args.product) + '|' + norm(args.winkel || args.naar);
          var belofte2 = fc.name === 'verwijder_van_lijst'
            ? verwijderVanLijst(args.product || '', args.winkel || '', false)
            : verplaatsVanLijst(args.product || '', args.van || '', args.naar || '', false);
          belofte2.then(function (r) {
            wisBezigMelding();
            if (ws && ws.readyState === 1) ws.send(JSON.stringify({ toolResponse: { functionResponses: [
              { id: fc.id, name: fc.name, response: { output: r.ok ? 'Zeg alleen: Gedaan' : 'Zeg exact: ' + r.tekst } }] } }));
          }).catch(function () { wisBezigMelding(); });
          return;
        }
        toolSleutel = norm(args.product) + '|' + norm(canonWinkel(args.winkel || ''));
        if (!String(args.winkel || '').trim()) {
          vraagWinkel(args.product || '').then(function () {
            if (ws && ws.readyState === 1) ws.send(JSON.stringify({ toolResponse: { functionResponses: [
              { id: fc.id, name: fc.name, response: { output: 'Vraag Robert alleen: Bij welke winkel? De app toont winkelknoppen. Voeg nog niets toe.' } }] } }));
          });
          return;
        }
        var echteWinkel = matchWinkel(args.winkel, bekendeWinkels);
        if (!echteWinkel) {
          vraagWinkel(args.product || '').then(function () {
            if (ws && ws.readyState === 1) ws.send(JSON.stringify({ toolResponse: { functionResponses: [
              { id: fc.id, name: fc.name, response: { output: 'Die winkel ken ik niet. Vraag Robert alleen: Bij welke winkel? Er is niets toegevoegd.' } }] } }));
          });
          return;
        }
        typMelding('⏳ Op lijst zetten…', 'bezig', 'spraak');
        zetOpLijst(args.product || '', echteWinkel).then(function (r) {
          bevestigLijst(r, false, 'spraak');
          if (ws && ws.readyState === 1) ws.send(JSON.stringify({ toolResponse: { functionResponses: [
            { id: fc.id, name: fc.name, response: { output: r.tekst } }] } }));
        }).catch(function () { wisBezigMelding(); });
      });
      return;
    }
    var sc = msg.serverContent;
    if (!sc) return;
    if (sc.inputTranscription && sc.inputTranscription.text) {
      inputTekst += sc.inputTranscription.text; laatsteSpraak = Date.now();
      bel('jijTekst', inputTekst.trim());
      liveBubbel('ik', inputTekst);
      if (isStopCommando(inputTekst)) { stopGesprek(''); return; }
    }
    if (sc.outputTranscription && sc.outputTranscription.text) {
      outputTekst += sc.outputTranscription.text;
      /* Nooit Gedaan tonen voor schrijven+teruglezen bevestigd is. */
      if (!(lijstActieBezig && /^\s*gedaan[.!]?\s*$/i.test(outputTekst))) {
        bel('muisTekst', outputTekst.trim());
        liveBubbel('muis', outputTekst);
      }
    }
    var parts = (sc.modelTurn && sc.modelTurn.parts) || [];
    parts.forEach(function (p) {
      if (p.inlineData && p.inlineData.data) speelPcm(p.inlineData.data);
      if (p.text) { outputTekst += p.text; if (!(lijstActieBezig && /^\s*gedaan[.!]?\s*$/i.test(outputTekst))) { bel('muisTekst', outputTekst.trim()); liveBubbel('muis', outputTekst); } }
    });
    if (sc.turnComplete) {
      sluitLiveBubbels();
      var gehoord = inputTekst; inputTekst = '';
      var uit = outputTekst; outputTekst = '';
      var wensGehoord = parseMuisje(gehoord);
      if (wensGehoord && norm(wensGehoord) !== wensSleutel) {
        /* Vangnet als Gemini de functie niet aanriep: zelf doorsturen.
           Gemini zegt de bevestiging, de app toont hem groot. */
        verwerkWens(wensGehoord, 'spraak', false).then(function (r) {
          clientTekst('Zeg exact dit tegen Robert en niets anders: ' +
            (r.ok ? (r.tekst.indexOf('Gedaan') === 0 ? 'Gedaan' : 'Doorgestuurd') : 'Niet gelukt, typ het even.'));
        });
      } else if (!wensGehoord && gehoord.trim() && /wat zei je/i.test(uit)) {
        /* Onverstaanbaar: één rustige herhaalvraag die Gemini al zei.
           Geen typkaart en geen tweede "typ het even" eroverheen. */
      }
      wensSleutel = '';
      if (isVraagTekst(gehoord)) { toolSleutel = ''; return; }
      var verplGehoord = parseVerplaats(gehoord);
      var verwGehoord = parseVerwijder(gehoord);
      var commandoSleutel = verplGehoord ? 'verplaats_op_lijst|' + norm(verplGehoord.product) + '|' + norm(verplGehoord.naar)
        : verwGehoord ? 'verwijder_van_lijst|' + norm(verwGehoord.product) + '|' + norm(verwGehoord.winkel) : '';
      var commando = commandoSleutel && commandoSleutel === toolSleutel ? null : verwerkCommando(gehoord, false);
      if (commando) {
        /* Vangnet als Gemini geen functie aanriep: zelf uitvoeren,
           Gemini leest het resultaat voor, kaart toont het ook. */
        commando.then(function (r) {
          clientTekst('Lees dit kort voor aan Robert en niets anders: ' + r.tekst);
        });
      }
      zoekSleutel = '';
      var zonderWinkel = parseZetZonderWinkel(gehoord);
      if (zonderWinkel && !wachtProduct) {
        vraagWinkel(zonderWinkel.product).then(function () {
          clientTekst('Vraag Robert alleen: Bij welke winkel?');
        });
      }
      var z = parseZet(gehoord);
      if (z) {
        var echteZ = matchWinkel(z.winkel, bekendeWinkels);
        if (!echteZ) { vraagWinkel(z.product); z = null; }
        else z.winkel = echteZ;
      }
      if (z) {
        var sleutel = norm(z.product) + '|' + norm(canonWinkel(z.winkel));
        if (sleutel !== toolSleutel && sleutel !== vangnetSleutel) {
          vangnetSleutel = sleutel;
          typMelding('⏳ Op lijst zetten…', 'bezig', 'spraak');
          zetOpLijst(z.product, z.winkel).then(function (r) {
            bevestigLijst(r, false, 'spraak');
            clientTekst(r.ok
              ? 'Zeg exact dit tegen Robert en niets anders: Gedaan'
              : 'Zeg exact dit tegen Robert en niets anders: ' + r.tekst);
          }).catch(function () { wisBezigMelding(); });
        }
      }
      toolSleutel = '';
    }
  }
  function verbind() {
    var key = localStorage.getItem(LS_KEY) || '';
    if (!key) { status('Plak eerst je Gemini-sleutel hieronder en tik Bewaar.'); stopGesprek(); return; }
    if (poging >= LADDER.length) { status('Gemini verbinden mislukte. Controleer sleutel/internet en tik opnieuw.'); stopGesprek(); return; }
    var stap = LADDER[poging];
    status('Verbinden met Gemini…');
    ws = new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=' + encodeURIComponent(key));
    ws.binaryType = 'arraybuffer';
    var setupTimer = setTimeout(function () { if (!setupKlaar && actief) { poging++; try { ws.close(); } catch (e) {} verbind(); } }, 12000);
    ws.onopen = function () { ws.send(setupJson(stap[0], stap[1])); };
    ws.onmessage = function (ev) {
      var tekst = typeof ev.data === 'string' ? ev.data : new TextDecoder().decode(ev.data);
      try { verwerkBericht(JSON.parse(tekst)); } catch (e) {}
      if (setupKlaar) clearTimeout(setupTimer);
    };
    ws.onerror = function () {};
    ws.onclose = function (ev) {
      clearTimeout(setupTimer);
      if (!actief) return;
      if (!setupKlaar && poging < LADDER.length - 1) { poging++; verbind(); return; }
      stopGesprek('Verbinding gesloten' + (ev.reason ? ': ' + ev.reason : '') + '. Microfoon uit.');
    };
  }
  function startGesprek() {
    if (actief) { stopGesprek(''); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      status('Microfoon niet beschikbaar in deze browser.'); return;
    }
    chatOpen = false; /* live praten is niet stil typen */
    haalWinkels().then(function (w) { bekendeWinkels = w; }).catch(function () {});
    actief = true; setupKlaar = false; poging = 0; greeted = false; inputTekst = ''; outputTekst = ''; sluitLiveBubbels(); toonTranscript();
    $('figuur').classList.add('aan'); checklist(); status('');
    playCtx = playCtx || new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
    try { var rp = playCtx.resume(); if (rp && rp.catch) rp.catch(function () {}); } catch (e) {} playNext = 0; playingUntil = 0;
    navigator.mediaDevices.getUserMedia(MIC_INSTELLINGEN)
      .then(function (s) {
        if (!actief) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        stream = s;
        actx = new (window.AudioContext || window.webkitAudioContext)();
        source = actx.createMediaStreamSource(stream);
        processor = actx.createScriptProcessor(4096, 1, 1);
        processor.onaudioprocess = function (e) { stuurAudio(e.inputBuffer.getChannelData(0), actx.sampleRate); };
        source.connect(processor); processor.connect(actx.destination);
        laatsteSpraak = Date.now();
        stilTimer = setInterval(function () {
          if (actief && setupKlaar && Date.now() - laatsteSpraak > 45000)
            stopGesprek('');
        }, 1000);
        verbind();
      })
      .catch(function () { stopGesprek('Tik op Muis om live te gaan.'); });
  }
  function stopGesprek(melding) {
    wisBezigMelding();
    actief = false; setupKlaar = false;
    if (begroetingTimer) { clearTimeout(begroetingTimer); begroetingTimer = null; }
    sluitLiveBubbels();
    if (stilTimer) { clearInterval(stilTimer); stilTimer = null; }
    if (processor) { try { processor.disconnect(); } catch (e) {} processor = null; }
    if (source) { try { source.disconnect(); } catch (e) {} source = null; }
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    if (actx) { actx.close().catch(function () {}); actx = null; }
    if (ws) { try { ws.close(); } catch (e) {} ws = null; }
    $('figuur').classList.remove('aan'); checklist();
    if (melding) status(melding);
  }

  var installPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); installPrompt = e;
    var b = $('installeer'); if (b) b.style.display = '';
  });
  window.addEventListener('appinstalled', function () {
    installPrompt = null;
    appGeinstalleerdBekend = true;
    werkBalkenBij();
  });
  function echtGeinstalleerd() {
    var ua = navigator.userAgent || '';
    if (/;\s*wv\)|WebView|Muse|FBAN|FBAV|Instagram|MicroMessenger|Line\//i.test(ua)) return false;
    if (/iphone|ipad|ipod/i.test(ua)) return window.navigator.standalone === true;
    return window.matchMedia('(display-mode: standalone)').matches && /[?&]bron=beginscherm(?:&|$)/.test(location.search);
  }
  function installeer() {
    var h = $('installeerHulp');
    if (echtGeinstalleerd()) {
      h.style.display = 'block'; h.textContent = 'Muis is al geïnstalleerd ✓'; return;
    }
    if (installPrompt) {
      installPrompt.prompt();
      installPrompt.userChoice.then(function (keuze) {
        if (keuze && keuze.outcome === 'accepted') { $('installeer').style.display = 'none'; }
        else { h.style.display = 'block'; h.textContent = 'Niet geïnstalleerd. Tik opnieuw op Installeren, of via Chrome ⋮ → App installeren.'; }
        installPrompt = null;
      });
      return;
    }
    h.style.display = 'block';
    h.textContent = /iphone|ipad|ipod/i.test(navigator.userAgent)
      ? 'Installeren: tik in Safari op Deel → Zet op beginscherm → Voeg toe.'
      : 'Installeren: tik in Chrome rechtsboven op ⋮ → App installeren (of: Toevoegen aan startscherm). Zie je dat niet, ververs de pagina en wacht even.';
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('versie').textContent = VERSIE;
    checklist();
    werkBalkenBij();
    if (navigator.getInstalledRelatedApps) {
      navigator.getInstalledRelatedApps().then(function (apps) {
        if (apps && apps.length) { appGeinstalleerdBekend = true; werkBalkenBij(); }
      }).catch(function () {});
    }
    var bewaardeCode = (localStorage.getItem(LS_CODE) || '').trim();
    if (bewaardeCode) sleutelSync(bewaardeCode).then(function (r) {
      if (r && r.actie === 'opgehaald') status('');
      else if (r && r.actie === 'gepusht') status('');
    }).catch(function () {});
    pasLayoutToe(false);
    $('wensKnop').addEventListener('click', function () {
      var invoer = $('wensTyp').value.trim();
      var commando = verwerkCommando(invoer, false);
      if (commando) {
        var zknop = $('wensKnop'); zknop.disabled = true;
        commando.then(function (r) {
          zknop.disabled = false;
          if (r.ok) { $('wensTyp').value = ''; $('wensKaart').style.display = 'none'; }
        });
        return;
      }
      var wens = parseMuisje(invoer) || invoer;
      if (!wens) { wensMislukt('', false); return; }
      var knop = $('wensKnop'); knop.disabled = true;
      verwerkWens(wens, 'typen', false).then(function (r) {
        knop.disabled = false;
        if (r.ok) $('wensTyp').value = '';
      });
    });
    $('contactBewaar').addEventListener('click', function () {
      if (!contactWacht) return;
      var nummer = schoonNummer($('contactNummer').value);
      if (!nummer) {
        actieKaart('Nummer', 'Dat nummer klopt niet. Vul een geldig telefoonnummer in.', '', '', true);
        /* stil: typen */
        return;
      }
      var c = contacten();
      c[norm(contactWacht.naam)] = nummer;
      try { localStorage.setItem(LS_CONTACTEN, JSON.stringify(c)); } catch (e) {}
      $('contactNummer').value = '';
      var wacht = contactWacht; contactWacht = null;
      if (wacht.soort === 'whatsapp') whatsappKlaar(wacht.naam, wacht.tekst, false);
      else belKlaar(wacht.naam, false);
    });
    $('figuur').addEventListener('click', startGesprek);
    $('praatKnop').addEventListener('click', startGesprek);
    /* App sluiten/verbergen/wegvegen = direct stoppen met luisteren
       (Robert 2026-12-22): microfoon en live-sessie uit, niets op
       de achtergrond. Terugkomen start niet vanzelf opnieuw. */
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && actief) stopGesprek('');
    });
    window.addEventListener('pagehide', function () { if (actief) stopGesprek(''); });
    window.addEventListener('beforeunload', function () { if (actief) stopGesprek(''); });
    $('typenKnop').addEventListener('click', function () {
      var kaart = $('typKaart');
      /* Transcript kan de kaart al tonen; Typen schakelt stil typen aan,
         niet de kaart dicht. */
      var open = !chatOpen;
      kaart.style.display = open ? 'block' : 'none';
      chatOpen = open;
      if (open) {
        /* Typen is stil (Robert 2026-12-22): live en microfoon uit,
           geen stem, conversatie met ballonnen als WhatsApp. */
        if (actief) stopGesprek('');
        if (window.speechSynthesis) { try { window.speechSynthesis.cancel(); } catch (e) {} }
        kaart.scrollIntoView({ behavior: 'smooth', block: 'center' });
        $('typ').focus();
      }
    });
    /* Instellen alleen prominent als sleutel of deelcode nog ontbreekt. */
    if (!localStorage.getItem(LS_KEY) || !localStorage.getItem(LS_CODE))
      $('instelKaart').open = true;
    /* installeren: inline script in index.html (werkt ook als app.js hapert) */
    $('bewaar').addEventListener('click', bewaar);
    $('wis').addEventListener('click', wis);
    function verstuurTyp() {
      var invoer = $('typ').value.trim();
      if (!invoer) return;
      $('typ').value = '';
      chatBericht(invoer, 'ik');
      var knop = $('typKnop'); knop.disabled = true;
      var klaar = function () { knop.disabled = false; $('typ').focus(); };
      /* Muis vroeg "Bij welke winkel?": dit bericht is de winkelnaam,
         of nee/stop om te annuleren. */
      if (wachtProduct) {
        if (/^(nee|stop|annuleer|laat maar)$/i.test(invoer.trim())) {
          wachtProduct = '';
          chatBericht('Oké, niets toegevoegd.', 'muis');
          klaar();
          return;
        }
        var productWacht = wachtProduct;
        haalWinkels().then(function (winkels) {
          bekendeWinkels = winkels; wachtWinkels = winkels;
          var echt = matchWinkel(invoer, winkels);
          if (echt) { zetWachtProduct(echt).then(klaar, klaar); return; }
          /* Vraag of onbekende naam: nooit winkelnaam, product blijft
             staan tot Robert een echte winkel kiest. */
          if (isVraagTekst(invoer)) {
            zoekInternet(invoer, 'typen', false).then(function () {
              if (wachtProduct === productWacht) vraagWinkel(productWacht).then(klaar, klaar);
              else klaar();
            }, klaar);
          } else {
            chatBericht('Die winkel ken ik niet. Kies een winkel voor ' + productWacht + ':', 'muis');
            vraagWinkel(productWacht).then(klaar, klaar);
          }
        }).catch(klaar);
        return;
      }
      var wens = parseMuisje(invoer);
      if (wens) { verwerkWens(wens, 'typen', false).then(klaar, klaar); return; }
      var commando = verwerkCommando(invoer, false);
      if (commando) { commando.then(klaar, klaar); return; }
      var z = parseZet(invoer);
      if (z) {
        var echtGetypt = matchWinkel(z.winkel, bekendeWinkels);
        if (!echtGetypt) { vraagWinkel(z.product).then(klaar, klaar); return; }
        zetOpLijst(z.product, echtGetypt).then(function (r) {
          bevestigLijst(r, false, 'typen'); klaar();
        }).catch(function () {
          chatBericht('Niet gelukt. Typ het hieronder.', 'muis'); klaar();
        });
        return;
      }
      /* Onderscheid (Robert 2026-12-22): kort product = boodschap,
         Muis vraagt de winkel; vraag = stil antwoord met bron.
         "Boter" typen mag nooit meer gaan zoeken. */
      var cls = classificeerGetypt(invoer);
      if (cls.soort === 'boodschap' && cls.winkel) {
        var echtCls = matchWinkel(cls.winkel, bekendeWinkels);
        if (!echtCls) { vraagWinkel(cls.product).then(klaar, klaar); return; }
        zetOpLijst(cls.product, echtCls).then(function (r) {
          bevestigLijst(r, false, 'typen'); klaar();
        }).catch(function () {
          chatBericht('Niet gelukt. Typ het hieronder.', 'muis'); klaar();
        });
        return;
      }
      if (cls.soort === 'boodschap') { vraagWinkel(cls.product).then(klaar, klaar); return; }
      if (cls.soort === 'twijfel') {
        chatBericht('Bedoelde je ' + cls.product + ' op de lijst, of is het een vraag?', 'muis', null, null, [
          { tekst: 'Op de lijst', actie: function () { vraagWinkel(cls.product); } },
          { tekst: 'Vraag', actie: function () { zoekInternet(invoer, 'typen', false); } }
        ]);
        klaar();
        return;
      }
      zoekInternet(invoer, 'typen', false).then(klaar, klaar);
    }
    $('typKnop').addEventListener('click', verstuurTyp);
    $('typ').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); verstuurTyp(); }
    });
    /* Update betrouwbaar, ook tegen de GitHub Pages-CDN (Robert bleef
       2026-12-22 op v2.3 hangen terwijl v2.4 al gepusht was: Pages serveerde
       minutenlang nog de oude bestanden, en no-store omzeilt alleen de
       browsercache, niet de CDN). Daarom drie lagen:
       1. versie.json ophalen met unieke query (?t=...): dat adres staat nooit
          in de CDN-cache, dus het antwoord is altijd vers. Staat daar een
          nieuwere versie dan deze pagina, dan één keer herladen naar een
          adres met unieke query, dat de CDN ook niet uit cache kan serveren.
          Lusbescherming: per doelversie hooguit één poging per sessie; lukt
          het nog niet (Pages nog aan het uitrollen), dan probeert de
          volgende opening het opnieuw. Sleutel/deelcode staan in
          localStorage en blijven bij herladen gewoon staan.
       2. Service worker registreren als sw.js?v=<versie>, zodat ook dat
          bestand per release een vers adres heeft.
       3. Neemt een nieuwe SW de controle over, dan één keer herladen.
          Eerste installatie (nog geen controller) herlaadt niet. */
    var updateBezig = false;
    function herlaadNaarVersie(doel) {
      if (updateBezig) return;
      try {
        if (sessionStorage.getItem('zm_update_poging') === doel) return;
        sessionStorage.setItem('zm_update_poging', doel);
      } catch (e) {}
      updateBezig = true;
      var q = /[?&]bron=beginscherm(?:&|$)/.test(location.search) ? '?bron=beginscherm&' : '?';
      location.replace('./' + q + 'update=' + encodeURIComponent(doel) + '&t=' + Date.now());
    }
    function controleerVersie() {
      if (updateBezig || actief) return;
      fetch('versie.json?t=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { return r && r.ok ? r.json() : null; })
        .then(function (j) {
          if (j && j.versie && versieNieuwere(j.versie, VERSIENUMMER))
            herlaadNaarVersie(String(j.versie));
        }).catch(function () {});
    }
    /* Update-query uit het adres halen zodra de nieuwe versie draait,
       zodat het adres schoon blijft (bron=beginscherm blijft staan). */
    try {
      if (/[?&]update=/.test(location.search) && window.history && history.replaceState)
        history.replaceState(null, '', location.pathname +
          (/[?&]bron=beginscherm(?:&|$)/.test(location.search) ? '?bron=beginscherm' : ''));
    } catch (e) {}
    controleerVersie();
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) controleerVersie();
    });
    /* Gelijk live bij openen (Robert 2026-12-22), alleen als de sleutel
       al op dit toestel staat. Houdt de browser de microfoon zonder tik
       tegen, dan blijft de Praat live-knop staan: één tik en live. */
    if (localStorage.getItem(LS_KEY)) {
      setTimeout(function () { if (!actief && !document.hidden && !chatOpen) startGesprek(); }, 700);
    }
    if ('serviceWorker' in navigator) {
      var hadController = !!navigator.serviceWorker.controller;
      var herladen = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (!hadController || herladen || updateBezig) return;
        herladen = true;
        try {
          if (sessionStorage.getItem('zm_update_herladen') === VERSIE) return;
          sessionStorage.setItem('zm_update_herladen', VERSIE);
        } catch (e) {}
        location.reload();
      });
      navigator.serviceWorker.register('sw.js?v=' + VERSIENUMMER, { updateViaCache: 'none' }).then(function (reg) {
        var zoekUpdate = function () { reg.update().catch(function () {}); };
        zoekUpdate();
        document.addEventListener('visibilitychange', function () {
          if (!document.hidden) zoekUpdate();
        });
      }).catch(function () {});
    }
  });
}
