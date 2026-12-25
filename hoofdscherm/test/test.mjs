import {createRequire} from 'node:module';
import assert from 'node:assert';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const app = require('../app.js');
let n = 0; const ok = (c,m)=>{assert.ok(c,m);n++;};
ok(app.WEB_VERSIE==='2.2','versie');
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
for (const t of ['Zwevende Muis','v2.2 web','🎤 Live','💬 Muse','Praat met Muse',
  '✓ Klaar, volgende stap','Start zweven','Ochtend','Toestemmingen','Analyse',
  'Sleutel','Update','Microfoon','Apparaat:','Telefoon','Tablet',
  'Ontworpen door Robert Reestman','APK v7.2',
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
/* v7.2 exact Robert screenshot 13:39 */
ok(html.includes('<h1>Zwevende Muis v2.2 web</h1>'),'titel volledig v2.2');
ok(html.includes('clamp(21px,6.5vw,30px)'),'titel past op scherm');
ok(!html.includes('&nbsp;&nbsp;&nbsp;'),'geen nbsp-titel afkapping');
ok(js.includes('BEZIG_MS = 4000'),'Bezig timeout');
ok(!js.includes("toonStatus('Bezig\u2026', true)"),'Bezig blijft niet staan');
ok(js.includes("toonStatus('Bezig\u2026', false, false, BEZIG_MS)"),'Bezig weg na actie');
console.log('hoofdscherm web tests OK:',n);
