import {createRequire} from 'node:module';
import assert from 'node:assert';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const app = require('../app.js');
let n = 0; const ok = (c,m)=>{assert.ok(c,m);n++;};
ok(app.WEB_VERSIE==='2.6','versie');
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
for (const t of ['Zwevende Muis','v2.6 web','🎤 Live','💬 Muse','Praat met Muse',
  '✓ Klaar, volgende stap','Start zweven','Ochtend','Toestemmingen','Analyse',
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
for (const c of ['openLive','openPraatMetMuse','startZweven','stopZweven',
  'openClaude','stapKlaar','openSectie','sectieGeopend','ochtendVernieuwen',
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
ok(html.includes('<h1>Zwevende Muis v2.6 web</h1>'),'titel volledig v2.3');
ok(html.includes('clamp(21px,6.5vw,30px)'),'titel past op scherm');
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
ok(app.gesprekZichtbaar({bezig:false,bubbels:[],status:''}),'v2.6 omhulsel altijd zichtbaar typen');
ok(app.gesprekZichtbaar(null),'v2.6 omhulsel zichtbaar zonder gesprek');
ok(app.bubbelKlasse(true)==='bubbel robert','bubbel rechts groen');
ok(app.bubbelKlasse(false)==='bubbel muis','bubbel links donker');
ok(app.gesprekStatusTekst({status:'Fleur luistert'})==='\u{1F338} luistert','status zonder naam');
ok(app.gesprekStatusTekst({bezig:true,modus:'live',status:''}).includes('Live'),'status live');
ok(app.gesprekStatusTekst({bezig:true,modus:'praat',status:''}).includes('Praat'),'status praat');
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
ok(js.includes("el('stapDetail').addEventListener('click', stapTik)"),'detail aanklikbaar');
ok(js.includes('Tik om te openen'),'detail hint');
/* v2.6 typen Robert: bij Muse geen typen mogelijk */
ok(app.typTekstSchoon('  hoi Robbie  ')==='hoi Robbie','typtekst schoon');
ok(app.typTekstSchoon('   ')==='','typtekst leeg');
ok(app.typTekstSchoon(null)==='','typtekst null');
ok(app.typTekstSchoon('x'.repeat(3000)).length===2000,'typtekst max 2000');
ok(app.typPlaceholder({stand:'paars'}).includes('Muse'),'placeholder paars Muse');
ok(app.typPlaceholder({stand:'roze'}).includes('\u{1F338}'),'placeholder roze bloemetje');
ok(!app.typPlaceholder({stand:'roze'}).includes('Fleur'),'placeholder geen naam');
ok(app.typPlaceholder({stand:'blauw'}).includes('muisje'),'placeholder blauw muisje');
for (const t of ['gesprekTypVeld','gesprekVerzend','Verzenden','enterkeyhint="send"'])
  ok(html.includes(t),'html typen '+t);
for (const c of ['typTekst','verstuurTypTekst','gesprekTypVeld','gesprekVerzend',
  "e.key === 'Enter'",'Update de app om vanuit dit'])
  ok(js.includes(c),'js typen '+c);
ok(js.includes('vanRobert: true, tekst: tekst'),'typbubbel meteen zichtbaar');
console.log('hoofdscherm web tests OK:',n);
