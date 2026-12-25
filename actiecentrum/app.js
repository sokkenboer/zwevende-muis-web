'use strict';
/* Actiecentrum web v1.5 — acties per apparaat uit meldingen.json,
   Live = Gemini Live met Roberts eigen sleutel alleen op dit toestel.
   Geen overbodige rusttekst: tekst alleen tijdens een actie, klaar = weg;
   echte fout blijft staan tot tik of oplossing. */
var VERSIE = 'v1.5 web';
var MUSE_URL = 'https://muse.ai';
var MELDINGEN_URL = 'https://raw.githubusercontent.com/sokkenboer/zwevende-muse/main/meldingen.json';
var LS_APPARAAT = 'actiecentrum_apparaat';
var LS_AFGEVINKT = 'actiecentrum_afgevinkt';
var LS_SLEUTEL = 'actiecentrum_gemini_sleutel';
var LS_DEELCODE = 'actiecentrum_deelcode';

/* ---------- pure logica (in Node getest) ---------- */
function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}
function isStopCommando(tekst) {
  var t = ' ' + norm(tekst) + ' ';
  return /\b(stop|stopp|stop maar|stop ermee|ophouden|hou op|stil maar|zwijg)\b/.test(t) &&
    !/\bstopcontact|stoppenkast|busstop|stopwoord\b/.test(t);
}
/* Melding -> actieregels. Genummerde uitleg "1) ... 2) ..." wordt per
   punt een eigen actie; anders is de melding zelf één actie.
   apparaat-veld filtert; zonder veld op beide apparaten.
   url (één) of urls (per genummerd punt) opent bij tikken op de regel. */
function meldingNaarActies(m, apparaat, nu) {
  if (!m || !m.id) return [];
  if (m.apparaat && apparaat && m.apparaat !== apparaat) return [];
  if (m.vanafMs && nu < m.vanafMs) return [];
  if (m.totMs && nu > m.totMs) return [];
  var uitleg = String(m.uitleg || '').trim();
  var punten = uitleg.match(/\d+\)\s*[^]+?(?=\s*\d+\)\s|$)/g);
  if (punten && punten.length > 1) {
    return punten.map(function (p, i) {
      return { id: m.id + '#' + (i + 1),
        tekst: p.replace(/^\d+\)\s*/, '').trim(),
        url: (m.urls && m.urls[i]) || '',
        detail: (m.details && m.details[i]) || m.detail || '' };
    }).filter(function (a) { return a.tekst; });
  }
  var tekst = String(m.tekst || m.titel || '').trim();
  if (!tekst) return [];
  return [{ id: m.id, tekst: tekst, url: m.url || '', detail: m.detail || uitleg || '' }];
}
function klapOm(openId, id) { return openId === id ? '' : id; }
/* Sleutelblok alleen tonen als er nog geen sleutel is, of bij wijzigen.
   Bewaard = ophalen-knop, veld en instructies weg. */
function sleutelZichtbaar(heeftSleutel, wijzigen) { return !heeftSleutel || !!wijzigen; }

/* ---------- v1.5: commando's, winkels, bubbels (puur) ---------- */
var STANDAARD_WINKELS = ['Aldi Nederland','Aldi Duitsland','Jumbo','Lidl',
  'Albert Heijn','Action','Turkse Toko',"Sam's Toko",'Nettorama','Plus',
  'Dirk','Hoogvliet','Spar','Ekoplaza','Vomar','DekaMarkt','Coop'];
var WINKEL_ALIAS = { 'aldi':'Aldi Nederland', 'ah':'Albert Heijn',
  'appie':'Albert Heijn', 'appie heijn':'Albert Heijn',
  'albert':'Albert Heijn', 'sam toko':"Sam's Toko", 'sams toko':"Sam's Toko",
  'sam stolp':"Sam's Toko", 'turkse':'Turkse Toko', 'toko':'Turkse Toko',
  'de action':'Action', 'eksen':'Action' };
function winkelGelijk(a, b) {
  var na = norm(a).replace(/ /g,''), nb = norm(b).replace(/ /g,'');
  if (!na || !nb) return false;
  if (na === nb) return true;
  var ca = WINKEL_ALIAS[norm(a)], cb = WINKEL_ALIAS[norm(b)];
  if (ca && cb && norm(ca) === norm(cb)) return true;
  var aldiA = na === 'aldi' || na === 'aldinederland';
  var aldiB = nb === 'aldi' || nb === 'aldinederland';
  return aldiA && aldiB;
}
/* Alleen bekende winkel (payload + standaard + alias); nooit verzinnen.
   Aldi = hernoemde Aldi uit payload, anders Aldi Nederland, nooit Duitsland. */
function matchWinkel(invoer, winkels) {
  var schoon = norm(invoer).replace(/^(bij )?(de |het |een )?/, '').trim();
  if (!schoon) return null;
  var lijst = [];
  (winkels || []).concat(STANDAARD_WINKELS).forEach(function (w) {
    if (w && !lijst.some(function (x) { return winkelGelijk(x, w); })) lijst.push(String(w).trim());
  });
  if (schoon === 'aldi' || schoon === 'aldi nederland') {
    for (var i = 0; i < lijst.length; i++) {
      var n = norm(lijst[i]);
      if (n.indexOf('aldi') === 0 && n.indexOf('duitsland') < 0) return lijst[i];
    }
    return 'Aldi Nederland';
  }
  for (var j = 0; j < lijst.length; j++)
    if (winkelGelijk(lijst[j], schoon)) return lijst[j];
  var canon = WINKEL_ALIAS[schoon];
  if (canon) {
    for (var k = 0; k < lijst.length; k++)
      if (winkelGelijk(lijst[k], canon)) return lijst[k];
    return canon;
  }
  return null;
}
function productNet(p) {
  var t = String(p || '').trim().replace(/\s+/g, ' ');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
}
/* Duidelijke commando's uit transcriptie (vangnet naast Gemini-tools).
   Loos woord of vraag raakt nooit de lijst. */
function parseCommando(tekst) {
  var t = norm(tekst);
  if (!t) return null;
  if (/^(wat moet ik( nog)? doen|wat staat er( nog)? open|welke melding|meldingen|nog te doen)\b/.test(t))
    return { naam: 'wat_moet_ik_doen' };
  if (/^(open|start) muse\b/.test(t) || t === 'muse openen')
    return { naam: 'open_muse' };
  if (/^(klaar|gedaan|stap klaar|volgende stap|afvinken)\b/.test(t) && t.split(' ').length <= 3)
    return { naam: 'stap_klaar' };
  var m = t.match(/^(?:zet|voeg|doe)\s+(.+?)\s+(?:op|in|aan)\s+(?:de\s+)?(?:boodschappen)?lijst(?:\s+bij\s+(?:de\s+|het\s+)?(.+))?$/);
  if (m && m[1] && !/^(hoe|wat|waarom)\b/.test(m[1]))
    return { naam: 'zet_op_lijst', product: productNet(m[1]), winkel: (m[2] || '').trim() };
  var m2 = t.match(/^(?:zet|voeg)\s+(.+?)\s+bij\s+(?:de\s+|het\s+)?(.+)$/);
  if (m2 && matchWinkel(m2[2], []))
    return { naam: 'zet_op_lijst', product: productNet(m2[1]), winkel: m2[2].trim() };
  return null;
}
/* Zet-besluit: winkel onbekend/ontbrekend -> navragen, niets zetten. */
function zetBesluit(product, winkel, winkels) {
  var p = productNet(product);
  if (!p) return { actie: 'vraag-product', melding: 'Welk product moet ik op de lijst zetten?' };
  var echt = winkel ? matchWinkel(winkel, winkels) : null;
  if (!echt) return { actie: 'vraag-winkel', product: p,
    melding: p + ', bij welke winkel?' };
  return { actie: 'zet', product: p, winkel: echt };
}
function meldingAntwoord(info) {
  if (!info || !info.actie) return 'Niets open. Alles is klaar.';
  var rest = info.totaal - info.gedaan;
  return (rest === 1 ? 'Nog één stap: ' : 'Nog ' + rest + ' stappen. Volgende: ')
    + info.actie.tekst;
}
/* Bubbels: partial transcriptie werkt dezelfde bubbel bij, nooit dubbel. */
function bubbelBij(bubbels, wie, tekst) {
  var uit = (bubbels || []).slice();
  var laatste = uit[uit.length - 1];
  if (laatste && laatste.wie === wie && !laatste.klaar) {
    uit[uit.length - 1] = { wie: wie, tekst: tekst, klaar: false };
  } else if (tekst) {
    uit.push({ wie: wie, tekst: tekst, klaar: false });
  }
  return uit;
}
function bubbelKlaar(bubbels) {
  return (bubbels || []).map(function (b) {
    return { wie: b.wie, tekst: b.tekst, klaar: true };
  });
}
function toolDeclaraties() {
  function veld(d) { return { type: 'STRING', description: d }; }
  function decl(naam, beschrijving, props, verplicht) {
    var params = { type: 'OBJECT', properties: props || {} };
    if (verplicht) params.required = verplicht;
    return { name: naam, description: beschrijving, parameters: params };
  }
  return [
    decl('zet_op_lijst',
      'Zet een product echt op Roberts Shopping List. Alleen bij een duidelijke opdracht zoals zet melk op de lijst, eventueel bij een bekende winkel. Nooit bij een vraag. Winkel leeg laten als Robert geen winkel noemt of je hem niet zeker verstond; de app vraagt dan zelf de winkel. Bevestig pas na het resultaat.',
      { product: veld('Het product, bijvoorbeeld melk'), winkel: veld('Bekende winkel zoals Jumbo of Aldi, leeg als niet genoemd of onzeker') },
      ['product']),
    decl('wat_moet_ik_doen',
      'Robert vraagt wat hij nog moet doen of welke melding er is. De app geeft zijn volgende stap voor dit apparaat terug; lees die kort voor.', {}),
    decl('stap_klaar',
      'Robert zegt dat de huidige stap klaar/gedaan is. De app vinkt hem af en geeft de volgende stap terug.', {}),
    decl('open_muse',
      'Robert wil Muse openen. De app opent Muse.', {})
  ];
}
function toolResultaatJson(id, naam, melding) {
  var niet = melding.indexOf('NIET:') === 0;
  var tekst = niet ? melding.slice(5) : melding;
  return JSON.stringify({ toolResponse: { functionResponses: [{
    id: id, name: naam,
    response: { gelukt: !niet, melding: tekst,
      instructie: 'Zeg exact dit tegen Robert en niets anders: ' + tekst }
  }] } });
}

function museRoute() { return 'https://muse.ai'; }
function stapInfo(meldingen, apparaat, afgevinkt, nu) {
  var alle = openActies(meldingen, apparaat, {}, nu);
  var open = alle.filter(function (a) { return !afgevinkt[a.id]; });
  return { totaal: alle.length, gedaan: alle.length - open.length,
    stap: open.length ? alle.length - open.length + 1 : alle.length,
    actie: open[0] || null };
}
function openActies(meldingen, apparaat, afgevinkt, nu) {
  var uit = [];
  (meldingen || []).forEach(function (m) {
    meldingNaarActies(m, apparaat, nu).forEach(function (a) {
      if (!afgevinkt[a.id]) uit.push(a);
    });
  });
  return uit;
}
var MIC_INSTELLINGEN = { audio: {
  echoCancellation: { ideal: true }, noiseSuppression: { ideal: false },
  autoGainControl: { ideal: true }, channelCount: { ideal: 1 } } };
function micGain(rms, vorige) {
  var doel = rms > 0.0015 ? Math.min(8, Math.max(1, 0.18 / rms)) : 2;
  var g = (vorige || 2) + (doel - (vorige || 2)) * 0.45;
  return Math.min(8, Math.max(1, g));
}
function versterk(v, gain) { var x = v * gain; return x / (1 + Math.abs(x)); }
var UITVOER_GAIN = 1.7;
function uitvoerVolume(v) {
  var x = v * UITVOER_GAIN, a = Math.abs(x);
  if (a <= 0.85) return x;
  return (x < 0 ? -1 : 1) * (0.85 + 0.15 * (1 - Math.exp(-(a - 0.85) / 0.15)));
}
var INSTRUCTIE = 'Je bent Muis, een vrolijke, warme assistente. Antwoord uitsluitend in het Nederlands, ' +
  'maximaal 1 korte zin, geen inleiding of geklets, verzin niets. Luister extra goed naar zachte ' +
  'Nederlandse spraak, klankfouten en Twents dialect; begrijp Twentse woorden, antwoord in het Nederlands. ' +
  'Onverstaanbaar: vraag één keer rustig: Wat zei je? Zeg zijn naam bijna nooit. ' +
  'Opdrachten voer je echt uit met je functies: zet_op_lijst bij zet <product> op de lijst, ' +
  'wat_moet_ik_doen bij wat moet ik nog doen, stap_klaar bij klaar/gedaan, open_muse bij open Muse. ' +
  'Nooit een winkel of product gokken: onzeker = winkel leeg laten of navragen. ' +
  'Bevestig een actie pas na het functieresultaat en zeg dan exact de melding uit het resultaat.';
var MODELLEN = ['models/gemini-4-live', 'models/gemini-3.8-live'];
function setupJson(model, niveau) {
  var setup = { model: model, generationConfig: { responseModalities: ['AUDIO'],
    speechConfig: { languageCode: 'nl-NL',
      voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } } } } };
  if (niveau >= 1) {
    setup.systemInstruction = { parts: [{ text: INSTRUCTIE }] };
    setup.inputAudioTranscription = {}; setup.outputAudioTranscription = {};
    setup.tools = [{ functionDeclarations: toolDeclaraties() }];
  }
  if (niveau === 2) setup.realtimeInputConfig = { automaticActivityDetection: {
    disabled: false, startOfSpeechSensitivity: 'START_SENSITIVITY_HIGH',
    endOfSpeechSensitivity: 'END_SENSITIVITY_LOW', prefixPaddingMs: 600, silenceDurationMs: 1600 } };
  return JSON.stringify({ setup: setup });
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { meldingNaarActies: meldingNaarActies, openActies: openActies,
    isStopCommando: isStopCommando, klapOm: klapOm, sleutelZichtbaar: sleutelZichtbaar, museRoute: museRoute, stapInfo: stapInfo, setupJson: setupJson, micGain: micGain,
    matchWinkel: matchWinkel, parseCommando: parseCommando, zetBesluit: zetBesluit,
    meldingAntwoord: meldingAntwoord, bubbelBij: bubbelBij, bubbelKlaar: bubbelKlaar,
    toolDeclaraties: toolDeclaraties, toolResultaatJson: toolResultaatJson, productNet: productNet };
}

/* ---------- browser ---------- */
if (typeof document !== 'undefined') {
  var $ = function (id) { return document.getElementById(id); };
  var apparaat = '';
  try { apparaat = localStorage.getItem(LS_APPARAAT) || ''; } catch (e) {}
  var afgevinkt = {};
  try { afgevinkt = JSON.parse(localStorage.getItem(LS_AFGEVINKT) || '{}') || {}; } catch (e) {}
  var meldingen = [];
  var openId = '';
  var actieTimer = null;

  function toonFout(tekst) {
    var f = $('fout'); f.textContent = tekst; f.style.display = tekst ? 'block' : 'none';
  }
  function actietekst(tekst) {
    var a = $('actietekst');
    if (actieTimer) { clearTimeout(actieTimer); actieTimer = null; }
    a.textContent = tekst || ''; a.style.display = tekst ? 'block' : 'none';
  }
  function klaarTekst() {
    actietekst('Gedaan ✓');
    actieTimer = setTimeout(function () { actietekst(''); }, 2000);
  }
  function scherm(naam) {
    $('actieScherm').style.display = naam === 'acties' ? 'block' : 'none';
    $('liveScherm').style.display = naam === 'live' ? 'block' : 'none';
    $('instelScherm').style.display = naam === 'instel' ? 'block' : 'none';
    $('titel').innerHTML = naam === 'live' ? '🎤 Live' : 'Actiecentrum&nbsp;&nbsp;<span class="versie">' + VERSIE + '</span>';
    if (naam !== 'acties') $('teller').classList.add('leeg');
  }
  function render() {
    var info = stapInfo(meldingen, apparaat, afgevinkt, Date.now());
    var a = info.actie;
    var teller = $('teller');
    teller.textContent = a ? String(info.totaal - info.gedaan) : '0';
    teller.classList.toggle('leeg', !a);
    var bak = $('acties'); bak.innerHTML = '';
    $('klaarKnop').style.display = a ? 'block' : 'none';
    if (!a) return;
    var rij = document.createElement('button'); rij.className = 'stap';
    rij.textContent = 'Stap ' + info.stap + ' van ' + info.totaal + ' — ' + a.tekst;
    if (!a.url) {
      var detail = document.createElement('span'); detail.className = 'detail';
      detail.textContent = a.detail || a.tekst;
      detail.style.display = openId === a.id ? 'block' : 'none';
      rij.appendChild(detail);
      rij.setAttribute('aria-expanded', openId === a.id ? 'true' : 'false');
    }
    rij.addEventListener('click', function () {
      if (a.url) { window.open(a.url, '_blank'); return; }
      openId = klapOm(openId, a.id);
      render();
    });
    bak.appendChild(rij);
  }
  $('klaarKnop').addEventListener('click', function () {
    var info = stapInfo(meldingen, apparaat, afgevinkt, Date.now());
    if (!info.actie) return;
    afgevinkt[info.actie.id] = Date.now();
    try { localStorage.setItem(LS_AFGEVINKT, JSON.stringify(afgevinkt)); } catch (e) {}
    openId = '';
    render();
  });
  function haalActies() {
    actietekst('Bezig…');
    return fetch(MELDINGEN_URL + '?_ac=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) {
        meldingen = (d && d.meldingen) || [];
        actietekst(''); toonFout(''); render();
      })
      .catch(function () {
        actietekst('');
        toonFout('Acties ophalen mislukte. Tik om opnieuw te proberen.');
      });
  }
  $('fout').addEventListener('click', function () { toonFout(''); haalActies(); });

  /* Instellingen */
  function markeerKeuze() {
    $('kiesTelefoon').classList.toggle('aan', apparaat === 'telefoon');
    $('kiesTablet').classList.toggle('aan', apparaat === 'tablet');
  }
  function kiesApparaat(wat) {
    apparaat = wat;
    try { localStorage.setItem(LS_APPARAAT, wat); } catch (e) {}
    markeerKeuze(); render();
  }
  $('kiesTelefoon').addEventListener('click', function () { kiesApparaat('telefoon'); });
  $('kiesTablet').addEventListener('click', function () { kiesApparaat('tablet'); });
  var sleutelWijzigen = false, deelcodeWijzigen = false;
  function heeftLS(k) { try { return !!(localStorage.getItem(k) || ''); } catch (e) { return false; } }
  function toonSleutelBlok() {
    var zichtbaar = sleutelZichtbaar(heeftLS(LS_SLEUTEL), sleutelWijzigen);
    $('sleutelBlok').style.display = zichtbaar ? 'block' : 'none';
    $('wijzigKnop').style.display = zichtbaar ? 'none' : '';
    if (zichtbaar) {
      try { $('sleutelVeld').value = localStorage.getItem(LS_SLEUTEL) || ''; } catch (e) {}
    }
    var dcZichtbaar = sleutelZichtbaar(heeftLS(LS_DEELCODE), deelcodeWijzigen);
    $('deelcodeBlok').style.display = dcZichtbaar ? 'block' : 'none';
    $('wijzigDeelcodeKnop').style.display = dcZichtbaar ? 'none' : '';
    if (dcZichtbaar) {
      try { $('deelcodeVeld').value = localStorage.getItem(LS_DEELCODE) || ''; } catch (e) {}
    }
    $('bewaarKnop').style.display = (zichtbaar || dcZichtbaar) ? '' : 'none';
  }
  $('instelKnop').addEventListener('click', function () {
    markeerKeuze();
    sleutelWijzigen = false; deelcodeWijzigen = false;
    toonSleutelBlok();
    scherm('instel');
  });
  $('wijzigKnop').addEventListener('click', function () {
    sleutelWijzigen = true;
    toonSleutelBlok();
    try { $('sleutelVeld').focus(); } catch (e) {}
  });
  $('wijzigDeelcodeKnop').addEventListener('click', function () {
    deelcodeWijzigen = true;
    toonSleutelBlok();
    try { $('deelcodeVeld').focus(); } catch (e) {}
  });
  $('terugKnop').addEventListener('click', function () { scherm('acties'); render(); });
  $('bewaarKnop').addEventListener('click', function () {
    /* Alleen zichtbare velden bewaren; deelcode genormaliseerd
       (streepje/spaties eruit), alleen lokaal op dit toestel. */
    try {
      if ($('sleutelBlok').style.display !== 'none') {
        var sleutel = $('sleutelVeld').value.trim();
        if (sleutel) localStorage.setItem(LS_SLEUTEL, sleutel);
        else localStorage.removeItem(LS_SLEUTEL);
        if ((localStorage.getItem(LS_SLEUTEL) || '') !== sleutel) throw new Error('bewaren');
      }
      if ($('deelcodeBlok').style.display !== 'none') {
        var code = $('deelcodeVeld').value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
        if (code) localStorage.setItem(LS_DEELCODE, code);
        else localStorage.removeItem(LS_DEELCODE);
        if ((localStorage.getItem(LS_DEELCODE) || '') !== code) throw new Error('bewaren');
      }
      sleutelWijzigen = false; deelcodeWijzigen = false;
      toonFout('');
      scherm('acties'); render();
      klaarTekst();
    } catch (e) { toonFout('Bewaren mislukte. Tik om het opnieuw te proberen.'); }
  });


  /* Shopping List-handen: deelcode -> versleuteld register -> token ->
     lijst AES-256-GCM. Schrijven + teruglezen, pas dan Gedaan.
     Deelcode alleen in localStorage op dit toestel. */
  var REGISTER_TOKEN = '79f38f67cb76d53f8733';
  var CODE_ALFABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function utf8(s) { return new TextEncoder().encode(s); }
  function b64enc(buf) {
    var bytes = new Uint8Array(buf), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function b64dec(str) {
    var bin = atob(str), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  function pbkdf2(code, salt, bits) {
    return crypto.subtle.importKey('raw', utf8(code), 'PBKDF2', false,
      [bits ? 'deriveBits' : 'deriveKey']).then(function (base) {
      var params = { name: 'PBKDF2', salt: salt, iterations: 600000, hash: 'SHA-256' };
      return bits ? crypto.subtle.deriveBits(params, base, 256)
        : crypto.subtle.deriveKey(params, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function httpJson(method, url, body) {
    if (method === 'GET') url += '?t=' + Date.now() + '-' + Math.floor(Math.random() * 1e9);
    return fetch(url, { method: method, cache: 'no-store',
      headers: body ? { 'Content-Type': 'application/json', 'Accept': 'application/json' }
                    : { 'Accept': 'application/json' },
      body: body || undefined }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    });
  }
  function losDeelcodeOp(code) {
    var kort = code.length === 8 &&
      code.split('').every(function (c) { return CODE_ALFABET.indexOf(c) >= 0; });
    if (!kort) return Promise.resolve(code.toLowerCase());
    return pbkdf2(code, utf8('ik-wordt-er-moe-van-lookup'), true).then(function (bits) {
      var hash = Array.prototype.map.call(new Uint8Array(bits), function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
      return httpJson('GET', 'https://api.npoint.io/' + REGISTER_TOKEN).then(function (body) {
        var entry = (JSON.parse(body).entries || {})[hash];
        if (!entry) throw new Error('code niet gevonden');
        var all = b64dec(entry.data);
        return pbkdf2(code, b64dec(entry.salt), false).then(function (key) {
          return crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12));
        }).then(function (pt) { return new TextDecoder().decode(pt); });
      });
    });
  }
  function payloadSleutel(token) {
    return crypto.subtle.digest('SHA-256', utf8('ik-wordt-er-moe-van:' + token))
      .then(function (h) {
        return crypto.subtle.importKey('raw', h, 'AES-GCM', false, ['encrypt', 'decrypt']);
      });
  }
  function leesLijst(token) {
    return httpJson('GET', 'https://api.npoint.io/' + token).then(function (body) {
      if (!body || body.trim() === 'null' || !body.trim()) return null;
      var o = JSON.parse(body);
      if (!o || !o.data) return null;
      var all = b64dec(o.data);
      return payloadSleutel(token).then(function (key) {
        return crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12));
      }).then(function (pt) { return JSON.parse(new TextDecoder().decode(pt)); });
    });
  }
  function schrijfLijst(token, payload) {
    var iv = new Uint8Array(12); crypto.getRandomValues(iv);
    return payloadSleutel(token).then(function (key) {
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, utf8(JSON.stringify(payload)));
    }).then(function (ct) {
      var all = new Uint8Array(12 + ct.byteLength);
      all.set(iv, 0); all.set(new Uint8Array(ct), 12);
      return httpJson('POST', 'https://api.npoint.io/' + token,
        JSON.stringify({ v: 1, data: b64enc(all) }));
    });
  }
  /* Zet product bij bekende winkel; onbekend -> navragen, niets zetten.
     Geeft meldingtekst, of NIET:... bij eerlijke fout/navraag. */
  var wachtProduct = '', laatsteZet = '', laatsteZetMs = 0;
  function zetOpLijst(product, winkel) {
    var code = '';
    try { code = localStorage.getItem(LS_DEELCODE) || ''; } catch (e) {}
    if (!code) return Promise.resolve(
      'NIET:Dat kan ik nog niet: er is geen deelcode bewaard. Vul hem één keer in bij Instellingen. Er is niets toegevoegd.');
    var sleutel = norm(product) + '|' + norm(winkel);
    if (sleutel === laatsteZet && Date.now() - laatsteZetMs < 30000)
      return Promise.resolve('Gedaan, ' + productNet(product).toLowerCase() + ' bij ' + winkel + ' ✓');
    return losDeelcodeOp(code).then(function (token) {
      function poging(n) {
        return leesLijst(token).then(function (payload) {
          if (!payload || !Array.isArray(payload.stores))
            throw new Error('lijst onleesbaar');
          var winkels = payload.stores.filter(function (st) { return !st.deleted; })
            .map(function (st) { return st.name; });
          var besluit = zetBesluit(product, winkel, winkels);
          if (besluit.actie === 'vraag-winkel') {
            wachtProduct = besluit.product;
            return 'NIET:' + besluit.melding;
          }
          if (besluit.actie !== 'zet') return 'NIET:' + besluit.melding;
          var store = null;
          payload.stores.forEach(function (st) {
            if (!st.deleted && winkelGelijk(st.name, besluit.winkel)) store = st;
          });
          if (!store) {
            store = { id: 'ac' + Date.now().toString(36), name: besluit.winkel,
              items: [], updatedAt: Date.now(), pos: payload.stores.length };
            payload.stores.push(store);
          }
          store.items = store.items || [];
          var bestaand = store.items.some(function (it) {
            return !it.deleted && norm(it.name) === norm(besluit.product);
          });
          if (!bestaand) {
            store.items.push({ id: String(Date.now()) + Math.random().toString(16).slice(2, 6),
              name: besluit.product, qty: '', done: false, updatedAt: Date.now() });
            store.updatedAt = Date.now();
          }
          return schrijfLijst(token, payload).then(function () {
            return leesLijst(token);
          }).then(function (controle) {
            var ok = controle && (controle.stores || []).some(function (st) {
              return winkelGelijk(st.name, besluit.winkel) &&
                (st.items || []).some(function (it) {
                  return !it.deleted && norm(it.name) === norm(besluit.product);
                });
            });
            if (!ok && n < 1) return poging(n + 1);
            if (!ok) return 'NIET:Het schrijven naar de lijst lukte niet zeker bij teruglezen. Er is niets bevestigd.';
            wachtProduct = '';
            laatsteZet = sleutel; laatsteZetMs = Date.now();
            return 'Gedaan, ' + besluit.product.toLowerCase() + ' bij ' + besluit.winkel + ' ✓';
          });
        });
      }
      return poging(0);
    }).catch(function (e) {
      return 'NIET:' + (e && e.message === 'code niet gevonden'
        ? 'Deze deelcode is niet gevonden. Controleer hem bij Instellingen. Er is niets toegevoegd.'
        : 'De lijst bereiken lukte niet. Er is niets toegevoegd.');
    });
  }
  function voerCommandoUit(naam, args) {
    args = args || {};
    if (naam === 'zet_op_lijst') return zetOpLijst(args.product || '', args.winkel || '');
    if (naam === 'wat_moet_ik_doen')
      return Promise.resolve(meldingAntwoord(stapInfo(meldingen, apparaat, afgevinkt, Date.now())));
    if (naam === 'stap_klaar') {
      var info = stapInfo(meldingen, apparaat, afgevinkt, Date.now());
      if (!info.actie) return Promise.resolve('Niets open. Alles is klaar.');
      afgevinkt[info.actie.id] = Date.now();
      try { localStorage.setItem(LS_AFGEVINKT, JSON.stringify(afgevinkt)); } catch (e) {}
      openId = ''; render();
      var volgende = stapInfo(meldingen, apparaat, afgevinkt, Date.now());
      return Promise.resolve(volgende.actie
        ? 'Gedaan ✓ Volgende: ' + volgende.actie.tekst
        : 'Gedaan ✓ Alles is klaar.');
    }
    if (naam === 'open_muse') {
      var venster = window.open(museRoute(), '_blank');
      if (!venster) location.href = museRoute();
      return Promise.resolve('Muse opent.');
    }
    return Promise.resolve('NIET:Dat kan ik nog niet.');
  }

  /* Live (Gemini) — microfoon alleen na tik op Live */
  var ws = null, stream = null, actx = null, source = null, processor = null;
  var playCtx = null, playNext = 0, playingUntil = 0;
  var actief = false, setupKlaar = false, poging = 0, inputTekst = '';
  var outputTekst = '', bubbels = [], toolDezeBeurt = false;
  var huidigeGain = 2, laatsteSpraak = 0, stilTimer = null;
  var LADDER = [];
  MODELLEN.forEach(function (m) { [2, 1, 0].forEach(function (n) { LADDER.push([m, n]); }); });


  /* WhatsApp-bubbels: Robert groen rechts, Gemini donker links.
     Praat maar! alleen tot de eerste zin. */
  function toonBubbels() {
    var bak = $('bubbels'); bak.innerHTML = '';
    $('praat').style.display = bubbels.length ? 'none' : 'block';
    bubbels.forEach(function (b) {
      var el = document.createElement('div');
      el.className = 'bubbel ' + (b.wie === 'robert' ? 'eigen' : 'gemini');
      el.textContent = b.tekst;
      bak.appendChild(el);
    });
    bak.scrollTop = bak.scrollHeight;
    window.scrollTo(0, document.body.scrollHeight);
  }
  function bubbel(wie, tekst) {
    if (!tekst) return;
    bubbels = bubbelBij(bubbels, wie, tekst);
    toonBubbels();
  }
  function systeemBubbel(tekst) {
    var laatste = bubbels[bubbels.length - 1];
    if (laatste && laatste.wie === 'gemini' && norm(laatste.tekst) === norm(tekst)) return;
    bubbels = bubbelKlaar(bubbels);
    bubbels.push({ wie: 'gemini', tekst: tekst, klaar: true });
    toonBubbels();
  }
  /* Vangnet: Gemini antwoordde zonder functie, of Robert antwoordt
     op de winkelvraag. Alleen duidelijke commando's, nooit gokken. */
  function vangnet(tekst) {
    if (wachtProduct) {
      var winkel = matchWinkel(tekst, []);
      if (winkel) {
        var product = wachtProduct; wachtProduct = '';
        zetOpLijst(product, winkel).then(function (melding) {
          systeemBubbel(melding.replace(/^NIET:/, ''));
        });
        return true;
      }
      if (norm(tekst).split(' ').length <= 3) {
        systeemBubbel(wachtProduct + ', bij welke winkel?');
        return true;
      }
      wachtProduct = '';
    }
    var cmd = parseCommando(tekst);
    if (!cmd) return false;
    voerCommandoUit(cmd.naam, cmd).then(function (melding) {
      systeemBubbel(melding.replace(/^NIET:/, ''));
    });
    return true;
  }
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
  function stuurAudio(floats, rate) {
    if (!ws || ws.readyState !== 1 || !setupKlaar) return;
    if (playCtx && playCtx.currentTime < playingUntil + 0.12) return;
    var ratio = rate / 16000, outLen = Math.floor(floats.length / ratio);
    var som = 0;
    for (var j = 0; j < floats.length; j++) som += floats[j] * floats[j];
    huidigeGain = micGain(Math.sqrt(som / Math.max(1, floats.length)), huidigeGain);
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
  function verwerkBericht(msg) {
    if (msg.setupComplete || msg.setup_complete) {
      setupKlaar = true; actietekst(''); laatsteSpraak = Date.now(); return;
    }
    var toolCall = msg.toolCall || (msg.serverContent && msg.serverContent.toolCall);
    if (toolCall && toolCall.functionCalls) {
      toolDezeBeurt = true;
      toolCall.functionCalls.forEach(function (call) {
        voerCommandoUit(call.name, call.args || {}).then(function (melding) {
          systeemBubbel(melding.replace(/^NIET:/, ''));
          if (ws && ws.readyState === 1)
            ws.send(toolResultaatJson(call.id || '', call.name, melding));
        });
      });
    }
    var sc = msg.serverContent;
    if (!sc) return;
    if (sc.inputTranscription && sc.inputTranscription.text) {
      inputTekst += sc.inputTranscription.text; laatsteSpraak = Date.now();
      bubbel('robert', inputTekst.trim());
      if (isStopCommando(inputTekst)) { stopLive(); return; }
    }
    if (sc.outputTranscription && sc.outputTranscription.text) {
      outputTekst += sc.outputTranscription.text;
      bubbel('gemini', outputTekst.trim());
    }
    var parts = (sc.modelTurn && sc.modelTurn.parts) || [];
    parts.forEach(function (p) {
      if (p.inlineData && p.inlineData.data) speelPcm(p.inlineData.data);
    });
    if (sc.turnComplete) {
      var gezegd = inputTekst.trim();
      bubbels = bubbelKlaar(bubbels); toonBubbels();
      if (gezegd && !toolDezeBeurt) vangnet(gezegd);
      inputTekst = ''; outputTekst = ''; toolDezeBeurt = false;
    }
  }
  function verbind() {
    var sleutel = '';
    try { sleutel = localStorage.getItem(LS_SLEUTEL) || ''; } catch (e) {}
    if (!sleutel) {
      stopLive();
      toonFout('Geen Gemini-sleutel op dit toestel. Tik hier om hem in te vullen.');
      $('fout').onclick = function () { toonFout(''); $('instelKnop').click(); };
      return;
    }
    if (poging >= LADDER.length) {
      stopLive();
      toonFout('Gemini verbinden mislukte. Controleer sleutel/internet en tik opnieuw op Live.');
      return;
    }
    var stap = LADDER[poging];
    actietekst('Bezig…');
    ws = new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=' + encodeURIComponent(sleutel));
    ws.binaryType = 'arraybuffer';
    var setupTimer = setTimeout(function () {
      if (!setupKlaar && actief) { poging++; try { ws.close(); } catch (e) {} verbind(); }
    }, 12000);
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
      stopLive();
      toonFout('Verbinding gesloten' + (ev.reason ? ': ' + ev.reason : '') + '. Microfoon uit.');
    };
  }
  function startLive() {
    if (actief) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toonFout('Microfoon niet beschikbaar in deze browser.'); return;
    }
    toonFout(''); scherm('live');
    actief = true; setupKlaar = false; poging = 0; inputTekst = '';
    outputTekst = ''; bubbels = []; toolDezeBeurt = false; wachtProduct = '';
    toonBubbels();
    playCtx = playCtx || new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
    try { var rp = playCtx.resume(); if (rp && rp.catch) rp.catch(function () {}); } catch (e) {}
    playNext = 0; playingUntil = 0;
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
          if (actief && setupKlaar && Date.now() - laatsteSpraak > 45000) stopLive();
        }, 1000);
        verbind();
      })
      .catch(function () {
        stopLive();
        toonFout('Microfoon niet toegestaan. Tik op Live en sta de microfoon toe.');
      });
  }
  function stopLive() {
    actief = false; setupKlaar = false; actietekst('');
    if (stilTimer) { clearInterval(stilTimer); stilTimer = null; }
    if (processor) { try { processor.disconnect(); } catch (e) {} processor = null; }
    if (source) { try { source.disconnect(); } catch (e) {} source = null; }
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    if (actx) { actx.close().catch(function () {}); actx = null; }
    if (ws) { try { ws.close(); } catch (e) {} ws = null; }
    scherm('acties'); render();
  }
  $('liveKnop').addEventListener('click', startLive);
  $('museKnop').addEventListener('click', function () {
    actietekst('Bezig…');
    var venster = window.open(museRoute(), '_blank');
    if (!venster) { location.href = museRoute(); return; }
    klaarTekst();
  });
  $('stopKnop').addEventListener('click', stopLive);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && actief) stopLive();
  });
  window.addEventListener('pagehide', function () { if (actief) stopLive(); });

  /* Start: apparaat nog niet gekozen -> eerst kiezen */
  if (!apparaat) { markeerKeuze(); scherm('instel'); }
  else scherm('acties');
  haalActies();
  setInterval(function () { if (!actief) haalActies(); }, 60000);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && !actief) haalActies();
  });

  /* Service worker: actief updaten, nieuwe versie vanzelf binnen */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js?v=1.5', { updateViaCache: 'none' })
      .then(function (reg) {
        reg.update().catch(function () {});
        setInterval(function () { reg.update().catch(function () {}); }, 60000);
      }).catch(function () {});
    var herladen = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (herladen || actief) return;
      herladen = true; location.reload();
    });
  }
}
