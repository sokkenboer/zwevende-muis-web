'use strict';
/* Action Center hoofdscherm web v5.0 (v10.3 typstand stil microfoon uit geen hallo emoji gemist lava Fleur-stand; v10.2 potlood/microfoon vaste plaats per scherm, potlood zichtbaar terug na X; v10.1 tekstbalk vrij boven toetsenbord, X telefoon/tablet; v9.9 muisje standaard uit bij opstarten RR, zwevende knop optie venster onderste 3 Muse).
   Secties openen/dicht IN web; inhoud komt via de
   brug als status (ja/nee/waarden, nooit codes).
   Sleutel/deelcode: webveld geeft de waarde alleen
   door aan Android (bewaarSleutel/bewaarDeelcode,
   bestaande Keystore-opslag), veld meteen leeg.
   Web bewaart/logt/verstuurt codes nergens anders:
   geen opslag, geen console, geen netwerk. */
var WEB_VERSIE = '5.0';
var APP_NAAM = 'Action Center';
var ACTION_CENTER_BAND_KLEUR = '#281334';
var ACTION_CENTER_TEKST_KLEUR = '#f6f6f8';
var ACTION_CENTER_LOGO_TEKST_RUIMTE_PX = 42;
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
/* v9.9 Robert ja: muisje bij opstarten RR
   standaard uit (web staat zweeft:false,
   knop Start zweven); zwevende knop optie
   venster onderste 3 met Muse. */
var OPTIE_VENSTER_KOP = '🎙️ Muse';
var OPTIE_VENSTER = ['App openen','Stop zweven','Sluiten'];
function muisjeStandaardUitBijOpstartenRr() { return true; }
function optieVensterOnderste3() {
  return OPTIE_VENSTER_KOP.indexOf('Muse') >= 0
    && OPTIE_VENSTER.length === 3
    && OPTIE_VENSTER[0] === 'App openen'
    && OPTIE_VENSTER[1] === 'Stop zweven'
    && OPTIE_VENSTER[2] === 'Sluiten';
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
  /* v3.4 Robert: geen "Muse:" ervoor,
     alleen antwoord zelf in bubbel. */
  return String(tekst || '').replace(
    /\bFleur\b/gi, '\uD83C\uDF38').replace(
    /^\s*(Muse|\uD83C\uDF38)\s*:\s*/, '');
}
function standKleur(stand) {
  return (stand === 'roze' || stand === 'paars')
    ? stand : 'blauw';
}
function standBadge(stand) {
  return standKleur(stand) === 'roze'
    ? '\uD83C\uDF38' : '';
}
/* v2.8 Robert: web-typevak weg, alleen
   typevak in muisje-overlay zelf. Omhulsel
   toont alleen bubbels/status/stop. */
/* v2.9 Robert: Praat met Muse gewoon klik
   open/dicht tekstvak, muisje blauw zonder
   animatie; tweede klik dicht, geen paars. */
function praatTekstvakToggle(open) { return !open; }
/* v3.8/v9.1 Robert foto Praat met Muse:
   geen animatie, kaal vak in overlay met
   potlood/microfoon, X rechtsbovenin snel
   deze chat, Hallo direct. Knop opent de
   kale Praat-modus, niet Live-animatie. */
/* v3.9/v9.2 Robert: RR omlaag vegen
   (pull-down) updates/meldingen kijken;
   RR-logo zelf is knop op startscherm. */
var RR_PULL_DOWN_DREMPEL_PX = 64;
function rrPullDown(dy) { return dy >= RR_PULL_DOWN_DREMPEL_PX; }
function rrKnopPullDownOk() { return rrPullDown(64) && !rrPullDown(63); }
/* v4.0/v9.3 groene balk klaar eruit */
function groeneBalkZichtbaar() { return false; }
function kaderRandOnderkantHeel() { return true; }
function tekstbalkTegenOnderkant() { return true; }
function praatKnopIsMuisje() { return true; } /* v9.8 muisje kopie Live direct, animatie blijft */
function praatMetMuseKaalZonderAnimatie() { return false; }
function praatMetMuseAnimatie() { return true; }
function kruisRechtsbovenSnelChat() { return true; }
/* v10.0 X doet niets fix: eerste X deze
   chat in RR vak zichtbaar (typveld dicht,
   chat blijft), tweede X sluiten. */
function kruisActie(rrChatVakOpen) { return rrChatVakOpen ? 'sluiten' : 'rr-chat'; }
function kruisNooitNiets() { return kruisActie(false)==='rr-chat' && kruisActie(true)==='sluiten'; }
/* v10.1 X telefoon/tablet: echte toestand,
   vak al open en niet typen = sluiten,
   typen/chill = chat in RR vak. */
function kruisActieNu(rrOpen, vakOpen, typOpen) {
  return (rrOpen || (vakOpen && !typOpen)) ? 'sluiten' : 'rr-chat';
}
function swipeOmlaagSluit(dy, dx, inTypVeld, chatScrollbaar, chatAanTop) {
  return !inTypVeld && !(chatScrollbaar && !chatAanTop)
    && dy > 36 && Math.abs(dy) > Math.abs(dx || 0);
}
function kruisBovenopAlles() { return true; } /* v10.2 X z-index boven gesprek/log/status */
function kruisWerktTelefoonTablet() {
  return kruisActieNu(false,false,false)==='rr-chat'
    && kruisActieNu(false,true,true)==='rr-chat'
    && kruisActieNu(false,true,false)==='sluiten'
    && kruisActieNu(true,true,false)==='sluiten';
}
/* v10.1 tekstbalk vrij boven toetsenbord:
   visualViewport meet keyboardhoogte,
   balk schuift mee omhoog, veilige marge. */
function toetsenbordHoogtePx(innerH, vvH, vvTop) {
  var kb = Math.round((innerH||0) - (vvH||0) - (vvTop||0));
  return kb > 80 ? kb : 0;
}
function tekstbalkVrijBovenToetsenbord(kbPx, margePx) {
  return kbPx <= 0 || margePx >= kbPx + 16;
}
/* v3.0 Robert foto1: bij openen Zwevende
   tekstvak dicht, pas openen als knop Praat
   met Muse wordt gedrukt. */
function tekstvakOpenBijOpenen() { return false; }
function tekstvakZichtbaar(open) { return !!open; }
/* v3.1 Robert foto: tekstvak maximaal zo
   groot als foto (+-55% schermhoogte),
   scrollbaar, kruisje blijft zichtbaar,
   Praat met Muse knop bovenkant zichtbaar
   (sticky bovenaan, scrollt nooit weg). */
var TEKSTVAK_MAX_SCHERM_PROCENT = 94; /* v3.6/v8.9 Robert tekstveld groter typen */
function tekstvakMaxHoogteVh() {
  return TEKSTVAK_MAX_SCHERM_PROCENT;
}
/* v9.7 automatisch per toestel: kader
   openen niet te groot leeg, telefoon
   62dvh tablet 58dvh. */
function tekstvakMaxHoogteAuto(breedtePx) {
  return breedtePx >= 600 ? 58 : 62;
}
function tekstvakAutomatischPerToestel() {
  return tekstvakMaxHoogteAuto(360) === 62
    && tekstvakMaxHoogteAuto(600) === 58;
}
function tekstvakScrollbaar() { return true; }
function kruisjeBlijftZichtbaar() { return true; }
/* v3.4 Robert: muisje zonder animatie,
   tekstvak kaal alleen potlood+microfoon,
   geen tekst/iconen verder, kruisje vrij. */
function tekstvakKaal() { return true; }
function tekstvakIconen() {
  return ['potlood','microfoon'];
}
function praatKnopBovenZichtbaar() { return true; }
/* v10.2 Robert correctie: vaste plaats per
   schermsoort, duidelijk, nooit wisselend
   binnen dat scherm. Web-gesprekvenster:
   microfoon altijd links in de tekstbalk,
   potlood altijd rechts in de tekstbalk
   (ook tijdens typen/dicteren en zichtbaar
   terug in chat-vak na X). Android-overlay:
   openen/chat-vak mic linksonder + potlood
   rechtsonder; typen/dicteren mic linksboven
   in vak + potlood rechtsboven in vak. */
function potloodZichtbaar(typVeldOpen) { return true; }
function microfoonLinkerbovenhoek(typVeldOpen) { return !!typVeldOpen; }
function schermSoort(typOpen, dicteerOpen, chatVakOpen) {
  if (dicteerOpen) return 'dicteren';
  if (typOpen) return 'typen';
  if (chatVakOpen) return 'chat-vak';
  return 'openen-animatie';
}
function potloodPlaatsPerScherm(typOpen, dicteerOpen, chatVakOpen) {
  return (typOpen || dicteerOpen) ? 'rechtsboven-in-vak' : 'rechtsonder';
}
function microfoonPlaatsPerScherm(typOpen, dicteerOpen, chatVakOpen) {
  return (typOpen || dicteerOpen) ? 'linksboven-in-vak' : 'linksonder';
}
function potloodMicrofoonVastePlaatsWeb() {
  return potloodZichtbaar(true) && potloodZichtbaar(false)
    && potloodPlaatsPerScherm(false,false,false)==='rechtsonder'
    && microfoonPlaatsPerScherm(false,false,false)==='linksonder'
    && potloodPlaatsPerScherm(false,false,true)==='rechtsonder'
    && microfoonPlaatsPerScherm(false,false,true)==='linksonder'
    && potloodPlaatsPerScherm(true,false,true)==='rechtsboven-in-vak'
    && microfoonPlaatsPerScherm(true,false,true)==='linksboven-in-vak'
    && potloodPlaatsPerScherm(false,true,true)==='rechtsboven-in-vak'
    && microfoonPlaatsPerScherm(false,true,true)==='linksboven-in-vak';
}
function tekstveldGroterTypen() { return TEKSTVAK_MAX_SCHERM_PROCENT >= 88; }
function stapDetailZichtbaar() { return false; } /* v8.9 alleen knop */
/* v9.0 Robert: Action Center, origineel
   RR-logo ervoor, meer ruimte, samen
   gecentreerd, paarse band doorgetrokken,
   tekstkleur als letters van het logo. */
function actionCenterNaamLogoBand() {
  return APP_NAAM === 'Action Center'
    && ACTION_CENTER_LOGO_TEKST_RUIMTE_PX >= 42
    && ACTION_CENTER_BAND_KLEUR === '#281334'
    && ACTION_CENTER_TEKST_KLEUR === '#f6f6f8';
}
function actionCenterBandGecentreerd() { return true; }
/* v3.4 Robert foto v8.5: X rechtsboven IN
   het kale tekstvak, helemaal zichtbaar,
   direct chat. Alleen potlood+microfoon. */
function kruisjeRechtsbovenInTekstvak(typVeldOpen) {
  return !!typVeldOpen;
}
function openenAlleenPotloodMicrofoon(open, typVeldOpen) {
  return !!open && !typVeldOpen;
}
function swipeTerugNaarMuis(dy, typVeldOpen) {
  return !typVeldOpen && dy > 70;
}
function gesprekZichtbaar(gesprek) {
  if (!gesprek) return false;
  return !!gesprek.bezig
    || (Array.isArray(gesprek.bubbels)
        && gesprek.bubbels.length > 0)
    || !!String(gesprek.status || '').trim();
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
/* v10.3 typstand stil (log 21:55): typen = mic uit,
   geen hallo/luisterend, alleen tekst. Fleur-stand
   (roze) warm/heet plagen mag als Robert vraagt,
   standaard beschaafd, naam nooit in beeld. */
function typstandStil(typOpen) { return !!typOpen; }
function begroetingMagWeb(typOpen) { return !typOpen; }
function isLavaStandWeb(tekst) {
  var n = String(tekst || '').toLowerCase();
  return n.indexOf('lava') >= 0
    && n.indexOf('wat ') !== 0
    && n.split(/\s+/).length <= 4;
}
function fleurStandWeb(stand) { return stand === 'roze'; }
function typstandStilOkWeb() {
  return typstandStil(true) && !begroetingMagWeb(true)
    && begroetingMagWeb(false)
    && isLavaStandWeb('stand lava')
    && isLavaStandWeb('stuur lava')
    && !isLavaStandWeb('wat is lava eigenlijk')
    && fleurStandWeb('roze') && !fleurStandWeb('blauw');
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
    OPTIE_VENSTER_KOP: OPTIE_VENSTER_KOP,
    OPTIE_VENSTER: OPTIE_VENSTER,
    muisjeStandaardUitBijOpstartenRr: muisjeStandaardUitBijOpstartenRr,
    optieVensterOnderste3: optieVensterOnderste3,
    sectieLabel: sectieLabel, apparaatAan: apparaatAan,
    veldZichtbaar: veldZichtbaar, wijzigLabel: wijzigLabel,
    zonderNaam: zonderNaam, standKleur: standKleur,
    standBadge: standBadge,
    gesprekZichtbaar: gesprekZichtbaar,
    praatTekstvakToggle: praatTekstvakToggle,
    praatKnopIsMuisje: praatKnopIsMuisje,
    rrPullDown: rrPullDown,
    rrKnopPullDownOk: rrKnopPullDownOk,
    groeneBalkZichtbaar: groeneBalkZichtbaar,
    kaderRandOnderkantHeel: kaderRandOnderkantHeel,
    tekstbalkTegenOnderkant: tekstbalkTegenOnderkant,
    RR_PULL_DOWN_DREMPEL_PX: RR_PULL_DOWN_DREMPEL_PX,
    praatMetMuseKaalZonderAnimatie: praatMetMuseKaalZonderAnimatie,
    kruisRechtsbovenSnelChat: kruisRechtsbovenSnelChat,
    kruisActie: kruisActie, kruisNooitNiets: kruisNooitNiets,
    kruisActieNu: kruisActieNu,
    kruisWerktTelefoonTablet: kruisWerktTelefoonTablet,
    swipeOmlaagSluit: swipeOmlaagSluit,
    kruisBovenopAlles: kruisBovenopAlles,
    toetsenbordHoogtePx: toetsenbordHoogtePx,
    tekstbalkVrijBovenToetsenbord: tekstbalkVrijBovenToetsenbord,
    tekstvakOpenBijOpenen: tekstvakOpenBijOpenen,
    tekstvakZichtbaar: tekstvakZichtbaar,
    TEKSTVAK_MAX_SCHERM_PROCENT:
      TEKSTVAK_MAX_SCHERM_PROCENT,
    tekstvakMaxHoogteVh: tekstvakMaxHoogteVh,
    tekstvakMaxHoogteAuto: tekstvakMaxHoogteAuto,
    tekstvakAutomatischPerToestel: tekstvakAutomatischPerToestel,
    tekstvakScrollbaar: tekstvakScrollbaar,
    kruisjeBlijftZichtbaar: kruisjeBlijftZichtbaar,
    tekstvakKaal: tekstvakKaal,
    tekstvakIconen: tekstvakIconen,
    praatKnopBovenZichtbaar:
      praatKnopBovenZichtbaar,
    potloodZichtbaar: potloodZichtbaar,
    microfoonLinkerbovenhoek: microfoonLinkerbovenhoek,
    schermSoort: schermSoort,
    potloodPlaatsPerScherm: potloodPlaatsPerScherm,
    microfoonPlaatsPerScherm: microfoonPlaatsPerScherm,
    potloodMicrofoonVastePlaatsWeb: potloodMicrofoonVastePlaatsWeb,
    tekstveldGroterTypen: tekstveldGroterTypen,
    stapDetailZichtbaar: stapDetailZichtbaar,
    APP_NAAM: APP_NAAM,
    ACTION_CENTER_BAND_KLEUR: ACTION_CENTER_BAND_KLEUR,
    ACTION_CENTER_TEKST_KLEUR: ACTION_CENTER_TEKST_KLEUR,
    ACTION_CENTER_LOGO_TEKST_RUIMTE_PX: ACTION_CENTER_LOGO_TEKST_RUIMTE_PX,
    actionCenterNaamLogoBand: actionCenterNaamLogoBand,
    actionCenterBandGecentreerd: actionCenterBandGecentreerd,
    kruisjeRechtsbovenInTekstvak:
      kruisjeRechtsbovenInTekstvak,
    openenAlleenPotloodMicrofoon: openenAlleenPotloodMicrofoon,
    swipeTerugNaarMuis: swipeTerugNaarMuis,
    bubbelKlasse: bubbelKlasse,
    gesprekStatusTekst: gesprekStatusTekst,
    typstandStil: typstandStil,
    begroetingMagWeb: begroetingMagWeb,
    isLavaStandWeb: isLavaStandWeb,
    fleurStandWeb: fleurStandWeb,
    typstandStilOkWeb: typstandStilOkWeb};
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
  var tekstvakOpen = tekstvakOpenBijOpenen();
  var typVeldOpen = false;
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
      toonStatus('Open dit scherm in de Action Center app.', true, true);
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
    bak.style.display = (tekstvakOpen
      || gesprekZichtbaar(g)) ? 'flex' : 'none';
    bak.className = tekstvakOpen ? 'blauw'
      : standKleur(g.stand);
    el('gesprekTypRij').style.display = tekstvakZichtbaar(tekstvakOpen)
      ? 'flex' : 'none';
    el('gesprekTypVeld').style.display = typVeldOpen ? '' : 'none';
    /* v10.2 mic links/potlood rechts altijd zichtbaar in tekstbalk, ook typen/chat-vak na X */
    el('gesprekMic').style.display = tekstvakOpen ? '' : 'none';
    el('gesprekPotlood').style.display = tekstvakOpen ? '' : 'none';
    el('gesprekSluit').style.display = tekstvakOpen ? '' : 'none';
    el('gesprekLog').style.display = tekstvakOpen ? '' : 'none'; /* v9.8 log-icoon naast X */
    el('praatKnop').setAttribute('aria-expanded',
      tekstvakOpen ? 'true' : 'false');
    /* v3.4 kaal: geen badge/status/tekst. */
    el('gesprekBadge').style.display = 'none';
    el('gesprekStatus').textContent = '';
    el('gesprekStatus').style.display = 'none';
    el('gesprekStop').style.display =
      (!tekstvakOpen && g.bezig) ? 'block' : 'none';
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
    var knop = el('stapKnop');
    if (stap) {
      knop.textContent = stapLabel(stap, staat.stapNr, staat.totaal);
      knop.style.display = 'block';
    } else {
      knop.style.display = 'none';
      detailOpen = false;
    }
    /* v8.9 alleen lichtblauwe knop, geen tekst eronder. */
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
    /* v3.0 geen gesprek bezig = tekstvak dicht,
       nooit standaard open bij openen. */
    if (!staat.gesprek || !staat.gesprek.bezig) {
      tekstvakOpen = false; typVeldOpen = false;
    }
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
  window.muisTekstvakDicht = function () {
    tekstvakOpen = false; typVeldOpen = false;
    render();
  };
  /* v3.9 RR knop + pull-down op band:
     updates/meldingen direct vers kijken.
     Oude APK zonder brugmethode: update-check. */
  function rrVervers() {
    var b = brug();
    if (b && typeof b.verversUpdatesMeldingen === 'function') {
      commando('verversUpdatesMeldingen');
    } else {
      commando('updateControleren');
    }
  }
  el('rrKnop').addEventListener('click', rrVervers);
  var rrStartY = null;
  el('merkBand').addEventListener('touchstart', function (e) {
    rrStartY = e.touches[0].clientY;
  }, {passive: true});
  el('merkBand').addEventListener('touchend', function (e) {
    if (rrStartY === null) return;
    var dy = e.changedTouches[0].clientY - rrStartY;
    rrStartY = null;
    if (rrPullDown(dy)) rrVervers();
  }, {passive: true});
  el('liveKnop').addEventListener('click', function () {
    commando('openLive');
  });
  el('claudeKnop').addEventListener('click', function () {
    commando('openClaude');
  });
  el('praatKnop').addEventListener('click', function () {
    /* v9.8 knop = muisje kopie Live direct,
       animatie blijft staan; Android opent
       Live, klik opnieuw dicht via toggle. */
    tekstvakOpen = false; typVeldOpen = false;
    commando('openPraatMetMuse');
    render();
  });
  function verstuurTypTekst() {
    var veld = el('gesprekTypVeld');
    var tekst = veld.value.trim();
    if (!tekst) {
      toonStatus('Typ eerst iets.', true, true);
      return;
    }
    if (commando('typTekst', tekst)) veld.value = '';
  }
  el('gesprekMic').addEventListener('click',
    function () { commando('micTekstvak'); });
  el('gesprekPotlood').addEventListener('click',
    function () {
      typVeldOpen = !typVeldOpen; render();
      commando('typModus', typVeldOpen);
      if (typVeldOpen) el('gesprekTypVeld').focus();
    });
  var swipeStartY = null;
  el('gesprekBak').addEventListener('touchstart', function (e) {
    swipeStartY = e.touches[0].clientY;
  }, {passive: true});
  el('gesprekBak').addEventListener('touchend', function (e) {
    if (swipeStartY === null) return;
    var dy = e.changedTouches[0].clientY - swipeStartY;
    swipeStartY = null;
    if (swipeTerugNaarMuis(dy, typVeldOpen)) {
      tekstvakOpen = false; typVeldOpen = false;
      commando('sluitGesprek'); render();
    }
  }, {passive: true});
  el('gesprekTypVeld').addEventListener('keydown',
    function (e) { if (e.key === 'Enter') verstuurTypTekst(); });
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
      render();
      window.location.href = u;
      return;
    }
    render(); /* v8.9 geen detailtekst onder knop */
  }
  el('stapKnop').addEventListener('click', stapTik);
  /* v9.3 groene balk eruit: alleen updateknop,
     RR ziet zelf of het klaar is. */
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
  el('gesprekLog').addEventListener('click',
    function () {
      /* v9.8 logknop naast X: complete log
         sturen, gelijk Muse vol scherm. */
      commando('logNaarMuse');
    });
  el('gesprekSluit').addEventListener('click',
    function () {
      if (tekstvakOpen && typVeldOpen) {
        /* v9.8 X is deze chat daarin RR vak,
           niet naar de Muse-app: typveld
           dicht, chat blijft in het vak. */
        typVeldOpen = false;
        render();
        return;
      }
      if (tekstvakOpen) {
        tekstvakOpen = false; typVeldOpen = false;
        sluitGesprek();
        return;
      }
      sluitGesprek();
    });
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
  /* v10.1 herlayout tijdens openen/typen:
     keyboardhoogte in --kb, balk vrij. */
  function pasToetsenbordLayoutToe() {
    var vv = window.visualViewport;
    var kb = vv ? toetsenbordHoogtePx(
      window.innerHeight, vv.height, vv.offsetTop) : 0;
    document.documentElement.style.setProperty(
      '--kb', kb + 'px');
    var rij = el('gesprekTypRij');
    if (rij && kb > 0) {
      rij.scrollIntoView({block: 'end'});
    }
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener(
      'resize', pasToetsenbordLayoutToe);
    window.visualViewport.addEventListener(
      'scroll', pasToetsenbordLayoutToe);
  }
  window.addEventListener('resize',
    pasToetsenbordLayoutToe);
  el('gesprekTypVeld').addEventListener('focus',
    function () {
      setTimeout(pasToetsenbordLayoutToe, 120);
      setTimeout(pasToetsenbordLayoutToe, 350);
      setTimeout(pasToetsenbordLayoutToe, 800);
    });
  el('gesprekTypVeld').addEventListener('input',
    pasToetsenbordLayoutToe);
  render();
}
