'use strict';
/* Zwevende Muis hoofdscherm web v2.6 (typen in gesprek-omhulsel).
   Secties openen/dicht IN web; inhoud komt via de
   brug als status (ja/nee/waarden, nooit codes).
   Sleutel/deelcode: webveld geeft de waarde alleen
   door aan Android (bewaarSleutel/bewaarDeelcode,
   bestaande Keystore-opslag), veld meteen leeg.
   Web bewaart/logt/verstuurt codes nergens anders:
   geen opslag, geen console, geen netwerk. */
var WEB_VERSIE = '2.6';
var BEZIG_MS = 4000;
var SECTIES = ['ochtend','toestemmingen','analyse',
  'sleutel','update','microfoon','apparaat'];
var ANALYSE_NAMEN = ['chat','beeld','audio','foutlog',
  'toestel','netwerk','micniveau'];
var TOESTEMMINGEN = [
  ['contacten','Contacten'],['bellen','Bellen'],
  ['agenda','Agenda'],['fotos',"Foto's"],
  ['microfoon','Microfoon'],['zweven','Over apps'],
  ['batterij','Batterij'],['meldingen','Meldingen'],
  ['installeren','Updates']];
function sectieGeldig(naam) {
  return SECTIES.indexOf(String(naam || '')) >= 0;
}
function analyseGeldig(naam) {
  return ANALYSE_NAMEN.indexOf(String(naam || '')) >= 0;
}
function toestemmingGeldig(sleutel) {
  for (var i = 0; i < TOESTEMMINGEN.length; i++) {
    if (TOESTEMMINGEN[i][0] === sleutel) return true;
  }
  return false;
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
function stapUrl(stap) {
  var u = stap && stap.url ? String(stap.url).trim() : '';
  return /^https:\/\//i.test(u) ? u : '';
}
function stapOpenStatus(stap) {
  var u = stapUrl(stap);
  if (!u) return '';
  return u.indexOf('drive.google.com') >= 0
    ? 'Drive opent\u2026' : 'Link opent\u2026';
}
function zweefLabel(zweeft) {
  return zweeft ? '📍 Stop zweven' : '📍 Start zweven';
}
function sleutelLabel(aanwezig, akkoord, open) {
  var basis = (aanwezig && akkoord)
    ? '🔑 Sleutel ✓' : '🔑 Sleutel';
  return basis + (open ? ' ▾' : ' ▸');
}
function sectieLabel(naam, open) {
  var labels = {ochtend:'🌅 Ochtend',
    toestemmingen:'🔐 Toestemmingen',
    analyse:'🔎 Analyse', sleutel:'🔑 Sleutel',
    update:'⬇️ Update', microfoon:'🎤 Microfoon'};
  return (labels[naam] || naam) + (open ? ' ▾' : ' ▸');
}
function apparaatAan(apparaat, naam) {
  return String(apparaat || '').toLowerCase() === naam;
}
/* Weg-na-bewaren: veld alleen als er nog niets
   bewaard is of Robert bewust op Wijzigen tikt. */
function veldZichtbaar(aanwezig, wijzigen) {
  return !aanwezig || !!wijzigen;
}
function wijzigLabel(wat, vinkje) {
  return wat + ' wijzigen' + (vinkje ? '  ✓' : '');
}

/* Fase 3 gesprek-omhulsel: bubbels/status/stand
   uit Android via brug. Stem/herkenning/TTS
   blijven Android; web toont alleen en stuurt
   Live/Praat/sluit-commando's. Geen persoonsnaam
   ooit in beeld: maskeren tot bloemetje. */
function zonderNaam(tekst) {
  return String(tekst || '').replace(
    /\bFleur\b/gi, '\uD83C\uDF38');
}
function standKleur(stand) {
  return (stand === 'roze' || stand === 'paars')
    ? stand : 'blauw';
}
function standBadge(stand) {
  return standKleur(stand) === 'roze'
    ? '\uD83C\uDF38' : '';
}
/* v2.6 Robert: bij Muse geen typen mogelijk.
   Omhulsel altijd zichtbaar met typeveld, ook
   zonder lopend gesprek; typen start dan Muse. */
function gesprekZichtbaar(gesprek) {
  return true;
}
function typTekstSchoon(tekst) {
  var t = String(tekst || '').trim();
  return t.length > 2000 ? t.slice(0, 2000) : t;
}
function typPlaceholder(gesprek) {
  var stand = standKleur(gesprek && gesprek.stand);
  if (stand === 'paars') return 'Typ aan Muse\u2026';
  if (stand === 'roze') return 'Typ\u2026 \uD83C\uDF38';
  return 'Typ aan muisje\u2026';
}
function bubbelKlasse(vanRobert) {
  return 'bubbel ' + (vanRobert ? 'robert' : 'muis');
}
function gesprekStatusTekst(gesprek) {
  if (!gesprek) return '';
  var status = zonderNaam(gesprek.status).trim();
  if (status) return status;
  if (gesprek.bezig && gesprek.modus === 'live') {
    return 'Live bezig\u2026';
  }
  if (gesprek.bezig && gesprek.modus === 'praat') {
    return 'Praat bezig\u2026';
  }
  return gesprek.bezig ? 'Bezig\u2026' : '';
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {WEB_VERSIE: WEB_VERSIE, SECTIES: SECTIES,
    ANALYSE_NAMEN: ANALYSE_NAMEN,
    TOESTEMMINGEN: TOESTEMMINGEN,
    sectieGeldig: sectieGeldig,
    analyseGeldig: analyseGeldig,
    toestemmingGeldig: toestemmingGeldig,
    eersteStap: eersteStap, stapLabel: stapLabel,
    stapUrl: stapUrl, stapOpenStatus: stapOpenStatus,
    zweefLabel: zweefLabel, sleutelLabel: sleutelLabel,
    sectieLabel: sectieLabel, apparaatAan: apparaatAan,
    veldZichtbaar: veldZichtbaar, wijzigLabel: wijzigLabel,
    zonderNaam: zonderNaam, standKleur: standKleur,
    standBadge: standBadge,
    gesprekZichtbaar: gesprekZichtbaar,
    bubbelKlasse: bubbelKlasse,
    gesprekStatusTekst: gesprekStatusTekst,
    typTekstSchoon: typTekstSchoon,
    typPlaceholder: typPlaceholder};
}
if (typeof document !== 'undefined') {
  var staat = {stappen: [], totaal: 0, stapNr: 1,
    versie: '', apparaat: '', zweeft: false,
    sleutelAanwezig: false, deelcodeAanwezig: false,
    deelcodeAkkoord: false, ochtendTekst: '',
    toestemmingen: [], analyse: {},
    micAan: true, micToegestaan: false,
    micTestBezig: false, micTestTekst: '', micNiveau: 0,
    webschermAan: true, wakkerAan: true,
    updateBeschikbaar: false, updateTekst: '',
    melding: '', meldingFout: false,
    gesprek: {bubbels: [], status: '',
      stand: 'blauw', bezig: false, modus: ''}};
  var detailOpen = false, statusTimer = null;
  var openSectieNaam = '';
  var sleutelWijzigen = false, deelcodeWijzigen = false;
  var laatsteMelding = null;
  function el(id) { return document.getElementById(id); }
  function toonStatus(tekst, blijft, fout, ms) {
    var s = el('status');
    s.textContent = tekst; s.style.display = 'block';
    s.className = fout ? 'fout' : '';
    if (statusTimer) clearTimeout(statusTimer);
    if (!blijft) statusTimer = setTimeout(function () {
      s.style.display = 'none'; s.textContent = '';
    }, ms || 2000);
  }
  function brug() {
    return (typeof MuisBrug !== 'undefined') ? MuisBrug : null;
  }
  /* Fase 2 herkennen aan bewaarSleutel; oudere APK
     (v7.0) valt terug op fase 1: sectie in Android
     openen, zodat het webscherm blijft werken. */
  function fase2() {
    var b = brug();
    return !!(b && typeof b.bewaarSleutel === 'function');
  }
  function commando(naam, arg, arg2) {
    var b = brug();
    if (!b || typeof b[naam] !== 'function') {
      toonStatus('Open dit scherm in de Zwevende Muis app.', true, true);
      return false;
    }
    /* v7.2: Bezig verdwijnt altijd, ook als er
       geen nieuwe staat terugkomt. */
    toonStatus('Bezig…', false, false, BEZIG_MS);
    try {
      if (arg2 !== undefined) b[naam](arg, arg2);
      else if (arg !== undefined) b[naam](arg);
      else b[naam]();
    } catch (e) {
      toonStatus('Dat lukte niet. Tik nog een keer.', true, true);
      return false;
    }
    return true;
  }
  function toon(elmt, zichtbaar) {
    if (elmt) elmt.style.display = zichtbaar ? '' : 'none';
  }
  function renderToestemmingen() {
    var lijst = el('toestemmingLijst');
    var aan = {};
    (staat.toestemmingen || []).forEach(function (t) {
      if (t && t.sleutel) aan[t.sleutel] = !!t.aan;
    });
    /* Rijen eenmalig bouwen, daarna alleen bijwerken. */
    if (!lijst.firstChild) {
      TOESTEMMINGEN.forEach(function (paar) {
        var rij = document.createElement('div');
        rij.className = 'toestRij';
        rij.setAttribute('data-toest', paar[0]);
        var naam = document.createElement('div');
        naam.className = 'naam';
        rij.appendChild(naam);
        ['Toestaan','Weigeren','Intrekken'].forEach(
          function (label) {
            var knop = document.createElement('button');
            knop.textContent = label;
            knop.className = label === 'Toestaan'
              ? 'toestaan' : 'grijs';
            knop.setAttribute('data-actie', label);
            knop.addEventListener('click', function () {
              var sleutel = paar[0];
              if (!toestemmingGeldig(sleutel)) return;
              if (label === 'Toestaan') {
                commando('toestemmingToestaan', sleutel);
              } else if (label === 'Weigeren') {
                commando('toestemmingWeigeren', sleutel);
              } else {
                commando('toestemmingIntrekken', sleutel);
              }
            });
            rij.appendChild(knop);
          });
        lijst.appendChild(rij);
      });
    }
    Array.prototype.forEach.call(lijst.children,
      function (rij) {
        var sleutel = rij.getAttribute('data-toest');
        var label = '';
        TOESTEMMINGEN.forEach(function (paar) {
          if (paar[0] === sleutel) label = paar[1];
        });
        var ok = !!aan[sleutel];
        var naam = rij.querySelector('.naam');
        naam.textContent = '';
        var teken = document.createElement('span');
        teken.className = ok ? 'vink' : 'kruis';
        teken.textContent = ok ? '✓ ' : '✗ ';
        naam.appendChild(teken);
        naam.appendChild(document.createTextNode(label));
        Array.prototype.forEach.call(
          rij.querySelectorAll('button'), function (knop) {
            var actie = knop.getAttribute('data-actie');
            toon(knop, ok ? actie === 'Intrekken'
              : actie !== 'Intrekken');
          });
      });
  }
  function renderGesprek() {
    var g = staat.gesprek || {};
    var bak = el('gesprekBak');
    bak.style.display = gesprekZichtbaar(g)
      ? 'block' : 'none';
    bak.className = standKleur(g.stand);
    var badge = el('gesprekBadge');
    badge.textContent = standBadge(g.stand);
    badge.style.display = badge.textContent
      ? 'block' : 'none';
    el('gesprekStatus').textContent =
      gesprekStatusTekst(g);
    el('gesprekStop').style.display = g.bezig
      ? 'block' : 'none';
    el('gesprekTypVeld').placeholder =
      typPlaceholder(g);
    var bakBubbels = el('gesprekBubbels');
    bakBubbels.textContent = '';
    (g.bubbels || []).forEach(function (bubbel) {
      if (!bubbel || !String(bubbel.tekst || '')
          .trim()) return;
      var div = document.createElement('div');
      div.className = bubbelKlasse(
        !!bubbel.vanRobert);
      div.textContent = zonderNaam(bubbel.tekst);
      bakBubbels.appendChild(div);
    });
  }
  function render() {
    renderGesprek();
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
      detail.textContent = (stap.detail || stap.tekst ||
        'Geen extra uitleg bij deze stap.') +
        (stapUrl(stap) ? ' Tik om te openen.' : '');
      detail.style.display = 'block';
    } else detail.style.display = 'none';
    el('zweefKnop').textContent = zweefLabel(staat.zweeft);
    /* Sectieknoppen + panelen (open/dicht in web). */
    var secties = document.querySelectorAll('[data-sectie]');
    for (var i = 0; i < secties.length; i++) {
      var naam = secties[i].getAttribute('data-sectie');
      var open = naam === openSectieNaam;
      secties[i].setAttribute('aria-expanded',
        open ? 'true' : 'false');
      secties[i].textContent = naam === 'sleutel'
        ? sleutelLabel(staat.sleutelAanwezig,
            staat.deelcodeAkkoord, open)
        : sectieLabel(naam, open);
      var paneel = el('paneel-' + naam);
      if (paneel) {
        paneel.className = 'paneel' + (open ? ' open' : '');
      }
    }
    /* Ochtend */
    el('ochtendTekst').textContent =
      staat.ochtendTekst || '';
    /* Toestemmingen */
    renderToestemmingen();
    /* Analyse */
    var analyse = staat.analyse || {};
    var vakjes = document.querySelectorAll('[data-analyse]');
    for (var j = 0; j < vakjes.length; j++) {
      var an = vakjes[j].getAttribute('data-analyse');
      vakjes[j].checked = !!analyse[an];
      var span = vakjes[j].parentNode.querySelector('span');
      if (span) {
        var basis = span.textContent.replace(/: (AAN|UIT)$/, '');
        span.textContent = basis +
          (analyse[an] ? ': AAN' : ': UIT');
      }
    }
    /* Sleutel/deelcode: alleen ja/nee uit Android. */
    toon(el('sleutelOntbreekt'), !staat.sleutelAanwezig);
    var sleutelVeldAan = veldZichtbaar(
      staat.sleutelAanwezig, sleutelWijzigen);
    toon(el('sleutelVeld'), sleutelVeldAan);
    toon(el('sleutelBewaarKnop'), sleutelVeldAan);
    toon(el('sleutelHalenLink'), sleutelVeldAan);
    toon(el('sleutelWijzigKnop'), !sleutelVeldAan);
    el('sleutelWijzigKnop').textContent =
      wijzigLabel('Sleutel', staat.sleutelAanwezig);
    el('sleutelWijzigKnop').className = 'klein' +
      (staat.sleutelAanwezig ? ' groenTekst' : '');
    var deelVeldAan = veldZichtbaar(
      staat.deelcodeAanwezig, deelcodeWijzigen);
    toon(el('deelcodeVeld'), deelVeldAan);
    toon(el('deelcodeBewaarKnop'), deelVeldAan);
    toon(el('deelcodeWijzigKnop'), !deelVeldAan);
    toon(el('deelcodeWisKnop'),
      staat.deelcodeAanwezig && deelcodeWijzigen);
    el('deelcodeWijzigKnop').textContent =
      wijzigLabel('Deelcode', staat.deelcodeAkkoord);
    el('deelcodeWijzigKnop').className = 'klein' +
      (staat.deelcodeAkkoord ? ' groenTekst' : '');
    /* Update */
    el('updateTekst').textContent = staat.updateTekst ||
      (staat.versie ? 'Versie v' + staat.versie : '');
    el('webschermSchakelaar').checked =
      !!staat.webschermAan;
    el('webschermLabel').textContent =
      'Webscherm aan/uit: ' +
      (staat.webschermAan ? 'AAN' : 'UIT');
    toon(el('updateInstalleerKnop'),
      !!staat.updateBeschikbaar);
    el('wakkerTekst').textContent = staat.wakkerAan ? ''
      : '📲 Wakker maken bij update: nog niet toegestaan.';
    toon(el('wakkerKnop'), !staat.wakkerAan);
    /* Microfoon */
    el('micTekst').textContent = !staat.micToegestaan
      ? 'Microfoon geblokkeerd — tik voor toestemming.'
      : (!staat.micAan ? 'Microfoon staat UIT.' : '');
    el('micTekst').className = 'tekst' +
      (staat.micToegestaan && staat.micAan ? '' : ' fout');
    el('micSchakelaar').checked = !!staat.micAan;
    el('micLabel').textContent = '🎤 Microfoon: ' +
      (staat.micAan ? 'AAN' : 'UIT');
    el('micToestaanKnop').textContent = staat.micToegestaan
      ? 'Microfoon opnieuw aanzetten 🎤'
      : 'Microfoon toestaan 🎤';
    el('micTestKnop').textContent = staat.micTestBezig
      ? 'Microfoontest stoppen' : 'Microfoon testen 🎤';
    el('micMeter').style.width =
      Math.max(0, Math.min(100, staat.micNiveau || 0)) + '%';
    el('micTestTekst').textContent =
      staat.micTestTekst || '';
    /* Apparaat */
    var tel = apparaatAan(staat.apparaat, 'telefoon');
    var tab = apparaatAan(staat.apparaat, 'tablet');
    el('telefoonKnop').textContent = tel ? '✓ Telefoon' : 'Telefoon';
    el('tabletKnop').textContent = tab ? '✓ Tablet' : 'Tablet';
    el('telefoonKnop').className = 'apparaat' + (tel ? ' aan' : '');
    el('tabletKnop').className = 'apparaat' + (tab ? ' aan' : '');
    if (staat.versie) el('apkVersie').textContent =
      'APK v' + staat.versie;
  }
  /* Android -> web: stappen/versie/apparaat/zweeft,
     sectiestatus en ja/nee voor sleutel/deelcode.
     Nooit de codes zelf. */
  window.muisWebState = function (json) {
    try {
      var nieuw = (typeof json === 'string')
        ? JSON.parse(json) : json;
      if (nieuw && typeof nieuw === 'object') staat = nieuw;
    } catch (e) { /* oude staat blijft staan */ }
    render();
    var melding = staat.melding || '';
    if (melding && melding !== laatsteMelding) {
      laatsteMelding = melding;
      toonStatus(melding, !!staat.meldingFout,
        !!staat.meldingFout);
    } else if (!melding) {
      laatsteMelding = null;
      el('status').style.display = 'none';
    }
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
  /* v2.5 Robert 14:11: stap met url opent extern
     (Drive) met zichtbare status; detail eronder
     is ook aanklikbaar. Zonder url: detail klappen. */
  function stapTik() {
    var stap = eersteStap(staat.stappen);
    if (!stap) { render(); return; }
    var u = stapUrl(stap);
    if (u) {
      toonStatus(stapOpenStatus(stap), false, false,
        BEZIG_MS);
      detailOpen = true; render();
      window.location.href = u;
      return;
    }
    detailOpen = !detailOpen; render();
  }
  el('stapKnop').addEventListener('click', stapTik);
  el('stapDetail').addEventListener('click', stapTik);
  el('klaarKnop').addEventListener('click', function () {
    var stap = eersteStap(staat.stappen);
    if (!stap) { render(); return; }
    if (commando('stapKlaar', String(stap.id))) {
      detailOpen = false;
    }
  });
  var sectieKnoppen =
    document.querySelectorAll('[data-sectie]');
  for (var i = 0; i < sectieKnoppen.length; i++) {
    sectieKnoppen[i].addEventListener('click', function () {
      var naam = this.getAttribute('data-sectie');
      if (!sectieGeldig(naam)) return;
      if (!fase2()) {
        /* APK v7.0: fase 1, Android-sectie openen. */
        commando('openSectie', naam);
        return;
      }
      openSectieNaam = openSectieNaam === naam ? '' : naam;
      render();
      if (openSectieNaam) commando('sectieGeopend', naam);
    });
  }
  el('ochtendVernieuwKnop').addEventListener('click',
    function () { commando('ochtendVernieuwen'); });
  var analyseVakjes =
    document.querySelectorAll('[data-analyse]');
  for (var j = 0; j < analyseVakjes.length; j++) {
    analyseVakjes[j].addEventListener('change', function () {
      var naam = this.getAttribute('data-analyse');
      if (analyseGeldig(naam)) {
        commando('zetAnalyse', naam, !!this.checked);
      }
    });
  }
  /* Sleutel: waarde alleen doorgeven aan Android,
     veld meteen leeg, niets bewaren of loggen. */
  el('sleutelBewaarKnop').addEventListener('click',
    function () {
      var veld = el('sleutelVeld');
      var waarde = veld.value.trim();
      veld.value = '';
      if (!waarde) {
        toonStatus('Voer eerst je sleutel in.', true, true);
        return;
      }
      sleutelWijzigen = false;
      commando('bewaarSleutel', waarde);
      waarde = '';
      render();
    });
  el('sleutelWijzigKnop').addEventListener('click',
    function () { sleutelWijzigen = true; render(); });
  el('sleutelHalenLink').addEventListener('click',
    function (e) {
      var b = brug();
      if (b && typeof b.sleutelHalen === 'function') {
        e.preventDefault();
        commando('sleutelHalen');
      }
      /* Zonder brug: gewone externe link. */
    });
  el('deelcodeBewaarKnop').addEventListener('click',
    function () {
      var veld = el('deelcodeVeld');
      var waarde = veld.value.trim();
      veld.value = '';
      if (!waarde) {
        toonStatus('Voer eerst de deelcode in.', true, true);
        return;
      }
      deelcodeWijzigen = false;
      commando('bewaarDeelcode', waarde);
      waarde = '';
      render();
    });
  el('deelcodeWijzigKnop').addEventListener('click',
    function () { deelcodeWijzigen = true; render(); });
  el('deelcodeWisKnop').addEventListener('click',
    function () {
      deelcodeWijzigen = false;
      commando('deelcodeWissen');
    });
  el('verbindingTestKnop').addEventListener('click',
    function () { commando('verbindingTesten'); });
  el('webschermSchakelaar').addEventListener('change',
    function () {
      commando('zetWebscherm', !!this.checked);
    });
  el('updateControleerKnop').addEventListener('click',
    function () { commando('updateControleren'); });
  el('updateInstalleerKnop').addEventListener('click',
    function () { commando('updateInstalleren'); });
  el('wakkerKnop').addEventListener('click',
    function () { commando('wakkerToestaan'); });
  el('testWakkerKnop').addEventListener('click',
    function () { commando('testWakkerMaken'); });
  el('zelftestKnop').addEventListener('click',
    function () { commando('zelftest'); });
  el('vorigeVersieKnop').addEventListener('click',
    function () { commando('vorigeVersie'); });
  el('micSchakelaar').addEventListener('change',
    function () {
      commando('zetMicrofoon', !!this.checked);
    });
  el('micToestaanKnop').addEventListener('click',
    function () { commando('microfoonToestaan'); });
  el('micTestKnop').addEventListener('click',
    function () { commando('microfoonTesten'); });
  function apparaatTik(naam) {
    if (apparaatAan(staat.apparaat, naam)) {
      toonStatus('Gedaan ✓'); return;
    }
    if (fase2()) commando('zetApparaat', naam);
    else commando('openSectie', 'apparaat');
  }
  el('telefoonKnop').addEventListener('click', function () {
    apparaatTik('telefoon');
  });
  el('tabletKnop').addEventListener('click', function () {
    apparaatTik('tablet');
  });
  /* v2.6 typen: veld + Enter/verzendknop via brug
     typTekst naar Android bestaande route (Muse-
     opdracht paars, Live getypte tekst anders).
     Bubbel meteen zichtbaar; Android-staat vervangt
     hem daarna door dezelfde bubbel. Geen codes:
     tekst gaat alleen naar Android, web bewaart/
     logt/verstuurt niets zelf. Oudere APK zonder
     typTekst: eerlijke update-melding, tekst blijft
     in het veld staan. */
  function verstuurTypTekst() {
    var veld = el('gesprekTypVeld');
    var tekst = typTekstSchoon(veld.value);
    if (!tekst) {
      toonStatus('Typ eerst iets.', true, true);
      veld.focus();
      return;
    }
    var b = brug();
    if (!b || typeof b.typTekst !== 'function') {
      toonStatus('Update de app om vanuit dit ' +
        'scherm te typen.', true, true);
      return;
    }
    if (!commando('typTekst', tekst)) return;
    veld.value = '';
    if (!staat.gesprek) {
      staat.gesprek = {bubbels: [], status: '',
        stand: 'blauw', bezig: false, modus: ''};
    }
    if (!Array.isArray(staat.gesprek.bubbels)) {
      staat.gesprek.bubbels = [];
    }
    staat.gesprek.bubbels.push(
      {vanRobert: true, tekst: tekst});
    render();
    veld.focus();
  }
  el('gesprekVerzend').addEventListener('click',
    verstuurTypTekst);
  el('gesprekTypVeld').addEventListener('keydown',
    function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        verstuurTypTekst();
      }
    });
  /* Rood kruis/stop: Android stopt het gesprek,
     bubbels weg, stand terug blauw standaard.
     Oudere APK zonder sluitGesprek: eerlijke
     melding, niets stiekem stoppen. */
  function sluitGesprek() {
    var b = brug();
    if (!b || typeof b.sluitGesprek !== 'function') {
      toonStatus('Update de app om het gesprek ' +
        'vanuit dit scherm te sluiten.', true, true);
      return;
    }
    commando('sluitGesprek');
    staat.gesprek = {bubbels: [], status: '',
      stand: 'blauw', bezig: false, modus: ''};
    render();
  }
  el('gesprekSluit').addEventListener('click',
    sluitGesprek);
  el('gesprekStop').addEventListener('click',
    sluitGesprek);
  /* Geen internet: eerlijk melden, geen stilte. */
  window.addEventListener('offline', function () {
    toonStatus('Geen internet. Muisje heeft ' +
      'verbinding nodig.', true, true);
  });
  window.addEventListener('online', function () {
    toonStatus('Verbinding terug \u2713');
  });
  /* Velden leeg als het scherm weggaat. */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      el('sleutelVeld').value = '';
      el('deelcodeVeld').value = '';
    }
  });
  render();
}
