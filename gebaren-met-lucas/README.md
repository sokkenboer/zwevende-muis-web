# Gebaren met Lucas

Speelse webversie (PWA) met drie varianten om te zien wat Lucas leuk vindt:
Kat & Sparkles, Plaatjes en Samen (zin met woordballonnen, NGT/NmG-schakelaar
alleen voor volwassenen). Geen druk, geen score, geen les.

Testversie v0.4.13 bevat 14 echte gebaren van dove gebaarders op video:
melk, auto, bal, boek, ballon, kat, eten, drinken, slapen, spelen,
klaar, helpen, pijn en opnieuw. Meer en nee zitten niet als exact woord
in SignBeach (alleen nog-meer en niet), dus die plaatjes staan er nog
niet in; er wordt geen gebaar verzonnen of vervangen.
Onbekende woorden zegt de app eerlijk ("hebben we nog niet") en zet ze op
een wensenlijst voor volwassenen; er wordt nooit een gebaar verzonnen.
Varianten (vooral drinken, ook klaar/helpen/pijn/opnieuw) en het
NmG/NGT-advies moeten nog door
Kentalis De Cirkelboog en/of de ouders bevestigd worden.

Gebarenvideo's: NGT-LEX-SignBeach (SignLab Amsterdam, Universiteit van
Amsterdam), CC BY-NC 4.0, https://doi.org/10.21942/uva.c.8233876
Bewerkt: video's gecomprimeerd naar 720px breed; inhoud ongewijzigd.
Alleen niet-commercieel familiegebruik.

Nieuw in v0.4: vaste invoerbalk onderin alle vensters (+ / Bericht aan Muse / microfoon),
tekst of spraak rechtstreeks versleuteld naar Muse met screenshot erbij
(automatisch, of kiezen via +), swipe omlaag om te verversen.
v0.4.1: slot eraf tot de deelcode gevonden is — app opent direct, tandwieltje
altijd zichtbaar; deelcode invoeren en slot aanzetten kan in het
volwassenenscherm achter tandwiel + pincode, slot standaard uit.
v0.4.2: scherm continu aan tijdens gebruik van de app (Wake Lock, standaard
aan, opnieuw aanvragen bij terugkeren; status en uit-schakelaar in het
volwassenenscherm).
v0.4.3: voorbeeld-werkwijze. Voorstel via de invoerbalk gaat rechtstreeks
versleuteld naar Muse (screenshot automatisch mee); Muse zet een voorbeeld
klaar in voorbeeld.json (apart van de echte config.json). De app checkt elke
minuut en bij swipe, toont rustig "Voorbeeld klaar — swipe omlaag", en na
swipe is de voorbeeld-layout zichtbaar met balk Voorbeeld + Zo goed /
Niet zo. Anders kan altijd via de invoerbalk. Zo goed/Niet zo gaat
versleuteld terug naar Muse; daarna bouwt Muse het echt terwijl Robert
verder speelt en komt er een melding in de app als het gereed is
("Klaar — swipe omlaag om te verversen").

v0.4.4: naam Lucas boven het startscherm weg (Robert vanuit de app);
de titel bovenaan het startscherm is nu alleen "Gebaren".

v0.4.5: na een geslaagde verzending via de invoerbalk toont de app
duidelijk "Verstuurd ✓" met de verstuurde tekst en opent daarna
gelijk de Muse-app (hatch://chat, zonder tekst in de link). Lukt dat
niet automatisch, dan blijft een paneel staan met knop Open Muse en
Blijf hier. Bij mislukte verzending opent er niets en blijft de tekst
staan. Zo goed/Niet zo opent Muse niet automatisch. Staat er een nieuwe
versie klaar, dan toont de app blijvend "Nieuwe versie klaar — tik om
te verversen" (ook bij terugkeer uit Muse: openen/focus/zichtbaar
worden checkt de config), en na verversen gaat hij verder op hetzelfde
scherm/woord.

v0.4.6: verstuurd-bericht en toast staan nu duidelijk boven de
invoerbalk (niet erachter), versieknop bovenin vrij onder het
tandwieltje, toetsenbord sluit na geslaagde verzending.

Live: https://sokkenboer.github.io/zwevende-muis-web/gebaren-met-lucas/

v0.4.8: vier nieuwe plaatjes klaar, helpen, pijn en opnieuw met echte
SignBeach front_M-video's (md5 gecontroleerd, gecomprimeerd naar
720px); meer en nee ontbreken eerlijk omdat die exacte woorden niet
in de bron zitten. Versienummer klein onder het tandwieltje. Open
Muse-knop en automatische sprong na versturen gaan nu via
https://muse.ai (hatch://chat deed op Roberts toestel niets);
exact deze chatpagina is niet te garanderen. Microfoon in de
invoerbalk blijft aan tot versturen: herkenner herstart zichzelf,
tekst vult live aan zonder dubbele stukken, versturen stopt hem.

v0.4.8: plus-menu (Screenshot maken/kiezen/Alleen tekst) verdwijnt na
een klik buiten het menu, op elk scherm; een tik op kat, Sparkles of
plaatje sluit het menu en doet gewoon zijn eigen actie, geen dode klik.

v0.4.9: knop "Nieuwe versie klaar" gefixt (Robert: knop werkt niet).
De ingebouwde config-startwaarde liep achter op config.json, dus de
knop verscheen bij elke start opnieuw, ook na verversen. Nu zijn ze
aan elkaar gekoppeld en bewaakt door een test; de knop verschijnt
alleen als er echt een nieuwere versie klaarstaat dan de draaiende,
ook via de status-klaar-route uit de brievenbus.

v0.4.10: groene knop "Volgende plaatje" op het gebaarscherm, naast
Nog een keer en Klaar. Eén tik gaat naar het volgende plaatje in de
volgorde van het overzicht (melk, auto, bal, boek, ballon, kat, eten,
drinken, slapen, spelen, klaar, helpen, pijn, opnieuw) en na opnieuw
weer naar melk, met video, woordlabel en lokale telling zoals bij
aantikken in het overzicht.

v0.4.11: groene Enterknop rechts naast het zinveld bij Samen
(Robert zag geen enterknop op de tablet). Tik erop: toetsenbord
dicht en de woordballonnen verschijnen gelijk, zoals Maak
ballonnen. Enter op het toetsenbord doet hetzelfde in plaats van
een nieuwe regel. Maak ballonnen, Spreek in en Hele zin blijven.

v0.4.12: Enter en Maak ballonnen bij Samen werken onmiskenbaar op
het toestel (Robert: Enter werkt niet, Ballon maken ook niet). Met
het toetsenbord open kon de klik verloren gaan doordat de layout
verschuift zodra het zinveld focus verliest; de actie loopt nu al
bij het aanraken van de knop, zonder dubbel te gebeuren. Na Enter
of Maak ballonnen gaat het toetsenbord dicht, verschijnt de
bevestiging "Ballonnen klaar" boven de invoerbalk, licht de eerste
bekende ballon op en worden de ballonnen in beeld gescrold als dat
nodig is.

v0.4.13: na versturen via het pijltje springt de app gelijk en
zonder vertraging naar de Muse-app zelf (Android launcher-intent
naar com.facebook.aura), geen website en geen inlogscherm meer.
Wordt de automatische sprong geblokkeerd, dan blijft het
verstuurd-paneel staan met knop Open Muse-app en Blijf hier.

Ontworpen door Robert Reestman. Versie v0.4.13 (testversie).
