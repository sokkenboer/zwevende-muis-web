import {createRequire} from 'node:module';
import assert from 'node:assert';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const app = require('../app.js');
let n = 0; const ok = (c,m)=>{assert.ok(c,m);n++;};
ok(app.WEB_VERSIE==='5.1','versie');
for (const s of ['ochtend','toestemmingen','analyse','sleutel','update','microfoon'])
  ok(app.sectieGeldig(s),'sectie '+s);
ok(!app.sectieGeldig('willekeurig'),'onbekende sectie');
ok(!app.sectieGeldig(''),'leeg ongeldig');
for (const a of ['chat','beeld','audio','foutlog','toestel','netwerk','micniveau'])
  ok(app.analyseGeldig(a),'analyse '+a);
ok(!app.analyseGeldig('sleutel'),'analyse sleutel geweigerd');
for (const t of ['contacten','bellen','agenda','fotos','microfoon','zweven','batterij','meldingen','installeren'])
  ok(app.toestemmingGeldig(t),'toestemming '+t);
ok(!app.toestemmingGeldig('camera'),'toestemming onbekend');
ok(app.eersteStap([])===null,'geen stap');
ok(app.eersteStap(null)===null,'null stappen');
ok(app.eersteStap([{id:'a',tekst:'X'}]).id==='a','eerste stap');
ok(app.stapLabel({tekst:'Installeer'},1,2)==='Stap 1 van 2 — Installeer','staplabel');
ok(app.stapLabel({tekst:'X'},3,2)==='Stap 3 van 3 — X','staplabel klem');
ok(app.zweefLabel(true)==='📍 Stop zweven','stop label');
ok(app.zweefLabel(false)==='📍 Start zweven','start label');
ok(app.sleutelLabel(true,true,false).includes('✓'),'sleutel vinkje');
ok(!app.sleutelLabel(true,false,false).includes('✓'),'geen vinkje zonder akkoord');
ok(app.sleutelLabel(true,true,true).endsWith('▾'),'sectie open pijl');
ok(app.sleutelLabel(false,false,false).endsWith('▸'),'sectie dicht pijl');
ok(app.sectieLabel('ochtend',true)==='🌅 Ochtend ▾','ochtend open label');
ok(app.sectieLabel('microfoon',false)==='🎤 Microfoon ▸','microfoon dicht label');
ok(app.apparaatAan('tablet','tablet'),'apparaat tablet');
ok(!app.apparaatAan('telefoon','tablet'),'apparaat mismatch');
/* Weg-na-bewaren */
ok(app.veldZichtbaar(false,false)===true,'veld zichtbaar zonder code');
ok(app.veldZichtbaar(true,false)===false,'veld weg na bewaren');
ok(app.veldZichtbaar(true,true)===true,'veld terug bij wijzigen');
ok(app.wijzigLabel('Sleutel',true)==='Sleutel wijzigen  ✓','sleutel wijzigen vinkje');
ok(app.wijzigLabel('Deelcode',true)==='Deelcode wijzigen  ✓','deelcode wijzigen vinkje');
ok(app.wijzigLabel('Deelcode',false)==='Deelcode wijzigen','deelcode geen vinkje');
const html = fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const js = fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
for (const t of ['Action Center','data:image/jpeg;base64,','merkBand','🎤 Live','💬 Muse',
  'Start zweven','Ochtend','Toestemmingen','Analyse',
  'Sleutel','Update','Microfoon','Apparaat:','Telefoon','Tablet',
  'Ontworpen door Robert Reestman','APK v7.7',
  'paneel-ochtend','paneel-toestemmingen','paneel-analyse','paneel-sleutel',
  'paneel-update','paneel-microfoon',
  'Voer hier de deelcode van de Shopping List in',
  'Voer hier je Gemini-sleutel in',
  'Sleutel bewaren','Deelcode bewaren','Sleutel wijzigen','Deelcode wijzigen',
  'Deelcode wissen','Verbinding testen',
  'Sleutel halen bij Google AI Studio','https://aistudio.google.com/api-keys',
  'Webscherm aan/uit','Update controleren','Update installeren',
  'Wakker maken toestaan','Zelftest','Vorige versie terugzetten',
  'Microfoon testen','Ochtend vernieuwen',
  'data-analyse="chat"','data-analyse="micniveau"'])
  ok(html.includes(t),'html '+t);
/* Elke knop heeft een brugcommando */
for (const c of ['openLive','startZweven','stopZweven',
  'openClaude','openSectie','sectieGeopend','ochtendVernieuwen',
  'toestemmingToestaan','toestemmingWeigeren','toestemmingIntrekken',
  'zetAnalyse','bewaarSleutel','bewaarDeelcode','deelcodeWissen',
  'sleutelHalen','verbindingTesten','zetWebscherm','updateControleren',
  'updateInstalleren','wakkerToestaan','testWakkerMaken','zelftest',
  'vorigeVersie','zetMicrofoon','microfoonToestaan','microfoonTesten',
  'zetApparaat','muisWebState'])
  ok(js.includes(c),'brug '+c);
/* Codes nooit web-opslag/log/netwerk */
ok(!/localStorage|sessionStorage|indexedDB|document\.cookie/.test(html+js),
  'geen web-opslag');
ok(!/console\.(log|info|warn|error|debug)/.test(js),'geen console-log');
ok(!/fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket/.test(js),
  'geen netwerk vanuit web');
ok((html.match(/type="password"/g)||[]).length===2,'twee wachtwoordvelden');
ok(html.includes('autocomplete="off"'),'autocomplete uit');
/* Veld meteen leeg bij bewaren */
ok(js.includes("veld.value = '';"),'veld meteen leeg');
ok(js.indexOf("veld.value = '';") < js.indexOf("commando('bewaarSleutel'"),
  'sleutelveld leeg voor brug');
/* Secties open/dicht in web, niet Android openen (fase2) */
ok(js.includes('openSectieNaam'),'sectie open/dicht in web');
ok(js.includes('fase2()'),'fase2-detectie met v7.0-terugval');
ok(js.includes('aria-expanded'),'aria-expanded secties');
/* Syntax van app.js zelf */
new Function(js.replace(/'use strict';/,''));
ok(true,'app.js parseert');
/* v7.2 exact Robert screenshot 13:39, v2.3 titel */
ok(html.includes('<h1>Action Center</h1>'),'v3.7 Action Center titel');
ok(html.includes('clamp(24px,7vw,30px)'),'titel past op scherm');
ok(!html.includes('&nbsp;&nbsp;&nbsp;'),'geen nbsp-titel afkapping');
ok(js.includes('BEZIG_MS = 4000'),'Bezig timeout');
ok(!js.includes("toonStatus('Bezig\u2026', true)"),'Bezig blijft niet staan');
ok(js.includes("toonStatus('Bezig\u2026', false, false, BEZIG_MS)"),'Bezig weg na actie');

/* Fase 3 gesprek-omhulsel v2.3 */
ok(app.standKleur('roze')==='roze','stand roze');
ok(app.standKleur('paars')==='paars','stand paars');
ok(app.standKleur('blauw')==='blauw','stand blauw standaard');
ok(app.standKleur('iets')==='blauw','stand onbekend blauw');
ok(app.standBadge('roze').includes('\u{1F338}'),'bloemetje roze');
ok(app.standBadge('paars')==='','geen badge paars');
ok(!app.zonderNaam('Hallo Fleur').includes('Fleur'),'naam gemaskeerd');
ok(app.zonderNaam('Hallo Fleur').includes('\u{1F338}'),'naam wordt bloemetje');
ok(app.gesprekZichtbaar({bezig:true,bubbels:[]}),'zichtbaar bezig');
ok(app.gesprekZichtbaar({bezig:false,bubbels:[{tekst:'hoi'}]}),'zichtbaar bubbel');
ok(!app.gesprekZichtbaar({bezig:false,bubbels:[],status:''}),'v2.8 leeg omhulsel weg, geen web-typevak');
ok(!app.gesprekZichtbaar(null),'v2.8 geen gesprek geen omhulsel');
ok(app.bubbelKlasse(true)==='bubbel robert','bubbel rechts groen');
ok(app.bubbelKlasse(false)==='bubbel muis','bubbel links donker');
ok(app.gesprekStatusTekst({status:'Fleur luistert'})==='\u{1F338} luistert','status zonder naam');
ok(app.gesprekStatusTekst({bezig:true,modus:'live',status:''}).includes('Live'),'status live');
ok(app.gesprekStatusTekst({bezig:true,modus:'praat',status:''}).includes('Muse'),'status Muse-brug');
for (const t of ['gesprekBak','gesprekBadge','gesprekStatus','gesprekSluit',
  'gesprekBubbels','gesprekStop','Stop gesprek','aria-label="Gesprek sluiten"'])
  ok(html.includes(t),'html gesprek '+t);
for (const c of ['sluitGesprek','renderGesprek','gesprekZichtbaar',
  'zonderNaam','offline','Geen internet. Muisje heeft '])
  ok(js.includes(c),'js gesprek '+c);
ok(html.includes('#gesprekBak.roze'),'roze rand web');
ok(html.includes('#gesprekBak.blauw{border-color:#1a73e8}'),'blauwe rand standaard web');
ok(html.includes('#gesprekBak.paars{border-color:#a855f7}'),'paarse rand Muse web');
ok(html.includes('#gesprekBak.roze{border-color:#ec4899}'),'roze rand web');
ok(html.includes('background:#b91c1c'),'rood kruis web');

/* v2.5 stap-klik Robert 14:11 */
ok(app.stapUrl({url:'https://drive.google.com/file/d/X/view'})==='https://drive.google.com/file/d/X/view','stap drive url');
ok(app.stapUrl({url:''})==='','stap url leeg');
ok(app.stapUrl({url:'http://x'})==='','stap url alleen https');
ok(app.stapOpenStatus({url:'https://drive.google.com/x'})==='Drive opent\u2026','drive status');
ok(!js.includes("el('stapDetail')"),'v3.6 geen detailtekst onder knop');
ok(!js.includes('Tik om te openen'),'v3.6 geen detail hint');
/* v10.4 geen Praat-knop/route */
ok(!html.includes('praatKnop') && !html.includes('Praat met Muse'),'v10.4 geen Praat-knop html');
ok(!js.includes('openPraatMetMuse') && !js.includes('praatKnop'),'v10.4 geen Praat-route js');
for (const t of ['gesprekTypVeld','gesprekMic','gesprekPotlood','gesprekTypRij'])
  ok(html.includes(t),'html tekstvak '+t);
for (const c of ['typTekst','verstuurTypTekst','tekstvakOpen',
  "bak.className = tekstvakOpen ? 'blauw'"])
  ok(js.includes(c),'js tekstvak '+c);
ok(js.includes("commando('sluitGesprek')"),'tweede klik dicht');
ok(js.includes("commando('openClaude')"),'Muse-knop naar Muse-app');
ok(js.includes('deze chat daarin RR vak'),'v4.5 X deze chat daarin RR vak niet Muse-app');
/* v3.0 Robert foto1: openen tekstvak dicht */
ok(app.tekstvakOpenBijOpenen()===false,'openen tekstvak dicht');
ok(app.tekstvakZichtbaar(false)===false,'standaard geen tekstvak');
ok(app.tekstvakZichtbaar(true)===true,'tekstvak zichtbaar na openen');
ok(js.includes('muisTekstvakDicht'),'reset bij openen');
ok(js.includes('tekstvakOpen = false'),'geen gesprek tekstvak dicht');
/* v3.4 tekstvak scrollbaar, kruisje zichtbaar */
ok(app.TEKSTVAK_MAX_SCHERM_PROCENT===94,'tekstvak groter max 88 procent');
ok(app.tekstvakMaxHoogteVh()===94,'tekstvak max 88dvh');
ok(app.tekstvakScrollbaar()===true,'tekstvak scrollbaar');
ok(app.kruisjeBlijftZichtbaar()===true,'kruisje blijft zichtbaar');
ok(app.kruisjeBlijftZichtbaar()===true,'kruisje boven zichtbaar');
for (const s of ['max-height:62dvh','overflow-y:auto',
  'position:sticky;top:0','flex-direction:column',
  '#gesprekKop{display:flex'])
  ok(html.includes(s),'html v3.4 '+s);
ok(js.includes("? 'flex' : 'none'"),'gesprekbak flex scroll');
const kruisBlok = js.slice(js.lastIndexOf("el('gesprekSluit')"));
ok(!kruisBlok.includes("commando('openClaude')"),'v4.5 X niet naar Muse-app');
ok(js.includes("commando('logNaarMuse')") && html.includes('gesprekLog'),'v4.5 logknop naast X complete log Muse vol scherm');
ok(app.tekstvakKaal()===true,'v3.4 tekstvak kaal');
ok(JSON.stringify(app.tekstvakIconen())==='["potlood","microfoon"]','v3.4 alleen potlood+microfoon');
ok(!html.includes('Verzenden') && !html.includes('Typ aan Muse'),'v3.4 geen tekst in tekstvak');
ok(js.includes("commando('micTekstvak')"),'v3.4 microfoon dicteren brug');
ok(app.kruisjeRechtsbovenInTekstvak(true)===true,'v3.4 X rechtsboven in tekstvak');
ok(app.kruisjeRechtsbovenInTekstvak(false)===false,'openen geen X');
ok(app.openenAlleenPotloodMicrofoon(true,false)===true,'openen alleen potlood+microfoon');
ok(app.swipeTerugNaarMuis(100,false)===true,'swipe terug Muis');
ok(js.includes('typVeldOpen'),'potlood opent veld');
ok(html.includes('justify-content:flex-end'),'v3.4 X rechts in kop');
ok(html.includes('#gesprekLog{z-index:35;margin-left:auto') && html.indexOf('id="gesprekLog"') < html.indexOf('id="gesprekSluit"'),'v4.5 log-icoon naast X helemaal rechts');
ok(html.indexOf('id="gesprekBak"') < html.indexOf('id="gesprekSluit"') && html.indexOf('id="gesprekSluit"') < html.indexOf('id="gesprekBubbels"'),'v3.4 X in tekstvak boven bubbels');
ok(app.zonderNaam('Muse: Hallo Robbie')==='Hallo Robbie','v3.4 geen Muse: ervoor alleen antwoord');
ok(app.muisjeAnimatieBlijft()===true && app.kruisRechtsbovenSnelChat()===true,'v4.5/v10.4 Live animatie blijft RR-vak kaal');
ok(!js.includes("commando('openPraatMetMuse')") && js.includes("commando('openLive')"),'v10.4 geen Praat-route Live behouden');
ok(app.tekstveldGroterTypen()===true,'v3.6 tekstveld groter typen');
ok(app.potloodZichtbaar(true)===true && app.potloodZichtbaar(false)===true,'v4.9 potlood altijd zichtbaar typen chat-vak');
ok(app.microfoonLinkerbovenhoek(true)===true && app.microfoonLinkerbovenhoek(false)===false,'v3.6 microfoon linkerbovenhoek typen');
ok(app.stapDetailZichtbaar()===false && !html.includes('stapDetail'),'v3.6 alleen lichtblauwe updateknop geen tekst eronder');
ok(app.APP_NAAM==='Action Center' && app.actionCenterNaamLogoBand(),'v3.7 Action Center naam logo band');
ok(app.actionCenterBandGecentreerd() && app.ACTION_CENTER_LOGO_TEKST_RUIMTE_PX>=42,'v3.7 logo ervoor meer ruimte gecentreerd');
for (const s of ['.merkBand{background:#281334','margin:0 -18px 14px','justify-content:center','align-items:center','gap:42px','color:#f6f6f8','alt="RR logo"></button><h1>Action Center</h1>'])
  ok(html.includes(s),'html v3.7 band '+s);
ok(!html.includes('<h1>Zwevende Muis'),'v3.7 geen oude naam in kop');
ok(app.rrKnopPullDownOk() && app.rrPullDown(64) && !app.rrPullDown(63),'v3.9 RR pull-down drempel');
ok(html.includes('id="rrKnop"') && html.includes('id="merkBand"'),'v3.9 RR knop startscherm');
ok(js.includes("commando('verversUpdatesMeldingen')") && js.includes("el('merkBand').addEventListener('touchend'"),'v3.9 pull-down direct vers brug');
ok(app.groeneBalkZichtbaar()===false && !html.includes('klaarKnop') && !html.includes('Klaar, volgende stap') && !js.includes('klaarKnop'),'v4.0 geen groene balk alleen updateknop');
ok(app.kaderRandOnderkantHeel() && app.tekstbalkTegenOnderkant() && app.TEKSTVAK_MAX_SCHERM_PROCENT>=94 && html.includes('max-height:62dvh') && html.includes('margin-top:auto'),'v4.1 kader onderkant heel vak groter tekstbalk onderkant');
ok(app.tekstvakAutomatischPerToestel()===true,'v9.7 automatisch per toestel kader');
ok(html.includes('max-height:58dvh'),'v9.7 tablet kader 58dvh');
ok(app.muisjeStandaardUitBijOpstartenRr()===true && app.zweefLabel(false)==='📍 Start zweven','v4.7 muisje standaard uit bij opstarten RR');
ok(app.optieVensterOnderste3()===true && app.OPTIE_VENSTER_KOP.includes('Muse') && app.OPTIE_VENSTER.join('|')==='App openen|Stop zweven|Sluiten','v4.7 zwevende knop optie venster onderste 3 Muse');
ok(app.kruisNooitNiets() && app.kruisActie(false)==='rr-chat' && app.kruisActie(true)==='sluiten','v4.7 X eerste chat RR vak tweede sluiten nooit niets');
ok(app.kruisWerktTelefoonTablet() && app.kruisActieNu(false,true,false)==='sluiten' && app.kruisActieNu(false,true,true)==='rr-chat','v4.8 X telefoon tablet eerste chat RR vak tweede sluiten nooit niets');
ok(app.toetsenbordHoogtePx(915,455,0)===460 && app.toetsenbordHoogtePx(853,433,0)===420 && app.tekstbalkVrijBovenToetsenbord(460,492) && html.includes('--kb') && js.includes('visualViewport'),'v4.8 tekstbalk vrij boven toetsenbord telefoon tablet visualViewport');
ok(app.potloodMicrofoonVastePlaatsWeb() && app.schermSoort(false,false,false)==='openen-animatie' && app.schermSoort(false,false,true)==='chat-vak' && app.schermSoort(true,false,true)==='typen' && app.schermSoort(false,true,true)==='dicteren','v4.9 vaste plaats per scherm openen chat-vak typen dicteren');
ok(html.includes('#gesprekMic{margin-right:auto}') && html.includes('#gesprekPotlood{margin-left:auto}') && js.includes("el('gesprekPotlood').style.display") && js.includes("el('gesprekMic').style.display"),'v4.9 web mic altijd links potlood altijd rechts tekstbalk zichtbaar terug na X');
ok(app.kruisWerktTelefoonTablet() && app.tekstbalkVrijBovenToetsenbord(460,492) && html.includes('--kb'),'v4.9 behoud X eerste chat RR tweede sluiten balk vrij toetsenbord');
ok(app.swipeOmlaagSluit(40,10,false,false,true) && app.swipeOmlaagSluit(40,10,false,true,true) && !app.swipeOmlaagSluit(40,10,false,true,false) && !app.swipeOmlaagSluit(40,10,true,false,true) && !app.swipeOmlaagSluit(30,0,false,false,true),'v4.9 swipe omlaag 36dp sluiten scrollen sluit niet typveld niet');
ok(app.kruisBovenopAlles() && html.includes('#gesprekSluit{z-index:40') && app.kruisWerktTelefoonTablet(),'v4.9 X bovenop alles eerste chat RR tweede sluiten');
ok(app.typstandStilOkWeb() && app.typstandStil(true) && !app.begroetingMagWeb(true) && app.isLavaStandWeb('stand lava') && app.fleurStandWeb('roze') && !app.fleurStandWeb('blauw') && js.includes("commando('typModus'"),'v5.1 typstand stil mic uit geen hallo lava Fleur roze standaard beschaafd');
ok(html.includes('id="liveKnop"') && html.includes('id="claudeKnop"') && html.includes('id="zweefKnop"') && js.includes('startZweven') && js.includes("commando('logNaarMuse')") && js.includes("commando('typTekst'") && app.kruisNooitNiets(),'v10.4 Live Start X log typen behouden');
console.log('hoofdscherm web tests OK:',n);
