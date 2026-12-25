'use strict';
/* Actiecentrum web v1.4 — acties per apparaat uit meldingen.json,
   Live = Gemini Live met Roberts eigen sleutel alleen op dit toestel.
   Geen overbodige rusttekst: tekst alleen tijdens een actie, klaar = weg;
   echte fout blijft staan tot tik of oplossing. */
var VERSIE = 'v1.4 web';
var MUSE_URL = 'https://muse.ai';
var MELDINGEN_URL = 'https://raw.githubusercontent.com/sokkenboer/zwevende-muse/main/meldingen.json';
var LS_APPARAAT = 'actiecentrum_apparaat';
var LS_AFGEVINKT = 'actiecentrum_afgevinkt';
var LS_SLEUTEL = 'actiecentrum_gemini_sleutel';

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
  'Onverstaanbaar: vraag één keer rustig: Wat zei je? Zeg zijn naam bijna nooit.';
var MODELLEN = ['models/gemini-4-live', 'models/gemini-3.8-live'];
function setupJson(model, niveau) {
  var setup = { model: model, generationConfig: { responseModalities: ['AUDIO'],
    speechConfig: { languageCode: 'nl-NL',
      voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } } } } };
  if (niveau >= 1) {
    setup.systemInstruction = { parts: [{ text: INSTRUCTIE }] };
    setup.inputAudioTranscription = {}; setup.outputAudioTranscription = {};
  }
  if (niveau === 2) setup.realtimeInputConfig = { automaticActivityDetection: {
    disabled: false, startOfSpeechSensitivity: 'START_SENSITIVITY_HIGH',
    endOfSpeechSensitivity: 'END_SENSITIVITY_LOW', prefixPaddingMs: 600, silenceDurationMs: 1600 } };
  return JSON.stringify({ setup: setup });
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { meldingNaarActies: meldingNaarActies, openActies: openActies,
    isStopCommando: isStopCommando, klapOm: klapOm, sleutelZichtbaar: sleutelZichtbaar, museRoute: museRoute, stapInfo: stapInfo, setupJson: setupJson, micGain: micGain };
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
  var sleutelWijzigen = false;
  function toonSleutelBlok() {
    var heeft = false;
    try { heeft = !!(localStorage.getItem(LS_SLEUTEL) || ''); } catch (e) {}
    var zichtbaar = sleutelZichtbaar(heeft, sleutelWijzigen);
    $('sleutelBlok').style.display = zichtbaar ? 'block' : 'none';
    $('bewaarKnop').style.display = zichtbaar ? '' : 'none';
    $('wijzigKnop').style.display = zichtbaar ? 'none' : '';
    if (zichtbaar) {
      try { $('sleutelVeld').value = localStorage.getItem(LS_SLEUTEL) || ''; } catch (e) {}
    }
  }
  $('instelKnop').addEventListener('click', function () {
    markeerKeuze();
    sleutelWijzigen = false;
    toonSleutelBlok();
    scherm('instel');
  });
  $('wijzigKnop').addEventListener('click', function () {
    sleutelWijzigen = true;
    toonSleutelBlok();
    try { $('sleutelVeld').focus(); } catch (e) {}
  });
  $('terugKnop').addEventListener('click', function () { scherm('acties'); render(); });
  $('bewaarKnop').addEventListener('click', function () {
    var sleutel = $('sleutelVeld').value.trim();
    try {
      if (sleutel) localStorage.setItem(LS_SLEUTEL, sleutel);
      else localStorage.removeItem(LS_SLEUTEL);
      var terug = localStorage.getItem(LS_SLEUTEL) || '';
      if (terug !== sleutel) throw new Error('bewaren');
      sleutelWijzigen = false;
      toonFout('');
      if (sleutel) { scherm('acties'); render(); }
      else toonSleutelBlok();
      klaarTekst();
    } catch (e) { toonFout('Bewaren mislukte. Tik om het opnieuw te proberen.'); }
  });

  /* Live (Gemini) — microfoon alleen na tik op Live */
  var ws = null, stream = null, actx = null, source = null, processor = null;
  var playCtx = null, playNext = 0, playingUntil = 0;
  var actief = false, setupKlaar = false, poging = 0, inputTekst = '';
  var huidigeGain = 2, laatsteSpraak = 0, stilTimer = null;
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
    var sc = msg.serverContent;
    if (!sc) return;
    if (sc.inputTranscription && sc.inputTranscription.text) {
      inputTekst += sc.inputTranscription.text; laatsteSpraak = Date.now();
      if (isStopCommando(inputTekst)) { stopLive(); return; }
    }
    var parts = (sc.modelTurn && sc.modelTurn.parts) || [];
    parts.forEach(function (p) {
      if (p.inlineData && p.inlineData.data) speelPcm(p.inlineData.data);
    });
    if (sc.turnComplete) inputTekst = '';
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
    navigator.serviceWorker.register('sw.js?v=1.4', { updateViaCache: 'none' })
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
