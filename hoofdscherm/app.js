'use strict';
/* Zwevende Muis hoofdscherm web v2.0 (fase 1).
   Alleen commando's naar Android via MuisBrug;
   geen sleutel/deelcode invoer of opslag in web. */
var WEB_VERSIE = '2.0';
var SECTIES = ['ochtend','toestemmingen','analyse',
  'sleutel','update','microfoon','apparaat'];
function sectieGeldig(naam) {
  return SECTIES.indexOf(String(naam || '')) >= 0;
}
function eersteStap(stappen) {
  if (!Array.isArray(stappen)) return null;
  for (var i = 0; i < stappen.length; i++) {
    if (stappen[i] && stappen[i].id) return stappen[i];
  }
  return null;
}
function stapLabel(stap, stapNr, totaal) {
  if (!stap) return '';
  var nr = Math.max(1, stapNr || 1);
  var tot = Math.max(nr, totaal || nr);
  return 'Stap ' + nr + ' van ' + tot + ' — ' +
    String(stap.tekst || '').trim();
}
function zweefLabel(zweeft) {
  return zweeft ? '📍 Stop zweven' : '📍 Start zweven';
}
function sleutelLabel(aanwezig, akkoord) {
  return (aanwezig && akkoord)
    ? '🔑 Sleutel ✓ ▸' : '🔑 Sleutel ▸';
}
function apparaatAan(apparaat, naam) {
  return String(apparaat || '').toLowerCase() === naam;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {WEB_VERSIE: WEB_VERSIE, SECTIES: SECTIES,
    sectieGeldig: sectieGeldig, eersteStap: eersteStap,
    stapLabel: stapLabel, zweefLabel: zweefLabel,
    sleutelLabel: sleutelLabel, apparaatAan: apparaatAan};
}
if (typeof document !== 'undefined') {
  var staat = {stappen: [], totaal: 0, stapNr: 1,
    versie: '', apparaat: '', zweeft: false,
    sleutelAanwezig: false, deelcodeAkkoord: false};
  var detailOpen = false, statusTimer = null;
  function el(id) { return document.getElementById(id); }
  function toonStatus(tekst, blijft) {
    var s = el('status');
    s.textContent = tekst; s.style.display = 'block';
    if (statusTimer) clearTimeout(statusTimer);
    if (!blijft) statusTimer = setTimeout(function () {
      s.style.display = 'none'; s.textContent = '';
    }, 2000);
  }
  function brug() {
    return (typeof MuisBrug !== 'undefined') ? MuisBrug : null;
  }
  function commando(naam, arg) {
    var b = brug();
    if (!b || typeof b[naam] !== 'function') {
      toonStatus('Open dit scherm in de Zwevende Muis app.', true);
      return false;
    }
    toonStatus('Bezig…', true);
    try {
      if (arg === undefined) b[naam](); else b[naam](arg);
    } catch (e) {
      toonStatus('Dat lukte niet. Tik nog een keer.', true);
      return false;
    }
    return true;
  }
  function render() {
    var stap = eersteStap(staat.stappen);
    var knop = el('stapKnop'), klaar = el('klaarKnop');
    if (stap) {
      knop.textContent = stapLabel(stap, staat.stapNr, staat.totaal);
      knop.style.display = 'block';
      klaar.style.display = 'block';
    } else {
      knop.style.display = 'none'; klaar.style.display = 'none';
      detailOpen = false;
    }
    var detail = el('stapDetail');
    if (stap && detailOpen) {
      detail.textContent = stap.detail || stap.tekst ||
        'Geen extra uitleg bij deze stap.';
      detail.style.display = 'block';
    } else detail.style.display = 'none';
    el('zweefKnop').textContent = zweefLabel(staat.zweeft);
    el('sleutelKnop').textContent =
      sleutelLabel(staat.sleutelAanwezig, staat.deelcodeAkkoord);
    var tel = apparaatAan(staat.apparaat, 'telefoon');
    var tab = apparaatAan(staat.apparaat, 'tablet');
    el('telefoonKnop').textContent = tel ? '✓ Telefoon' : 'Telefoon';
    el('tabletKnop').textContent = tab ? '✓ Tablet' : 'Tablet';
    el('telefoonKnop').className = 'apparaat' + (tel ? ' aan' : '');
    el('tabletKnop').className = 'apparaat' + (tab ? ' aan' : '');
    if (staat.versie) el('apkVersie').textContent =
      'APK v' + staat.versie;
  }
  /* Android -> web: alleen stappen/versie/apparaat/
     zweeft en ja/nee voor sleutel/deelcode. */
  window.muisWebState = function (json) {
    try {
      var nieuw = (typeof json === 'string')
        ? JSON.parse(json) : json;
      if (nieuw && typeof nieuw === 'object') staat = nieuw;
    } catch (e) { /* oude staat blijft staan */ }
    render();
    el('status').style.display = 'none';
  };
  el('liveKnop').addEventListener('click', function () {
    commando('openLive');
  });
  el('claudeKnop').addEventListener('click', function () {
    commando('openClaude');
  });
  el('praatKnop').addEventListener('click', function () {
    commando('openPraatMetMuse');
  });
  el('zweefKnop').addEventListener('click', function () {
    commando(staat.zweeft ? 'stopZweven' : 'startZweven');
  });
  el('stapKnop').addEventListener('click', function () {
    var stap = eersteStap(staat.stappen);
    if (!stap) { render(); return; }
    if (stap.url) {
      toonStatus('Bezig…', true);
      window.location.href = stap.url;
      return;
    }
    detailOpen = !detailOpen; render();
  });
  el('klaarKnop').addEventListener('click', function () {
    var stap = eersteStap(staat.stappen);
    if (!stap) { render(); return; }
    if (commando('stapKlaar', String(stap.id))) {
      detailOpen = false;
    }
  });
  var secties = document.querySelectorAll('[data-sectie]');
  for (var i = 0; i < secties.length; i++) {
    secties[i].addEventListener('click', function () {
      var naam = this.getAttribute('data-sectie');
      if (sectieGeldig(naam)) commando('openSectie', naam);
    });
  }
  function apparaatTik(naam) {
    if (apparaatAan(staat.apparaat, naam)) {
      toonStatus('Gedaan ✓'); return;
    }
    commando('openSectie', 'apparaat');
  }
  el('telefoonKnop').addEventListener('click', function () {
    apparaatTik('telefoon');
  });
  el('tabletKnop').addEventListener('click', function () {
    apparaatTik('tablet');
  });
  render();
}
