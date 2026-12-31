# Code-Review und Korrekturkandidaten – ChatGPT

Stand: 31.12.2026 · Basis: `53ea46718b3332d8b75a82618244e73865f35859` (main)

- Mod 7.0: `src/InterfaceUpdate.js`, Git-Blob `681855a92dd3ad4924035f8ea1f7c15d3f51e533`
- Browser 8.0: `src/InterfaceUpdate-Overlay.user.js`, Git-Blob `4cc3149f763a4a3398eece378a01d11fef35abb9`
- Gelesen: HANDOVER, AGENTS, TASKS, PROJECT, ARCHITECTURE, ROLL20_API, DESIGN_SYSTEM, CHANGELOG und beide aktuellen Quelldateien. Keine Archivfassung verwendet.

## Status und Aussagekraft

Statische Codeprüfung. Die nachfolgenden Auslöser sind abgeleitete Testfälle, keine im echten Roll20 reproduzierten Angriffe. Die Bezeichnung „belegt“ bezieht sich auf den Codepfad, nicht auf das tatsächliche Plattformverhalten. Die beiden Änderungskandidaten wurden aus dem aktuellen Quelltext abgeleitet und im JavaScript-Parser geprüft. Die Patchdateien wurden zusätzlich mit `git apply --stat` gelesen. Ein lokaler vollständiger Checkout war nicht möglich (DNS/Netzwerkbeschränkung). Weder die Patchanwendung auf einen lokalen Checkout noch `npm test` oder ein echtes Roll20-Spiel wurden von ChatGPT ausgeführt. Claudes bestandene Tests gelten für den ursprünglichen Stand 7.0/8.0.

GitHub-Lesen funktioniert; Anlegen eines Git-Trees und eines Zweiges wurden mit HTTP 403 (Resource not accessible by integration) abgelehnt. Kein bestätigter Schreibvorgang. main, HANDOVER und TASKS auf GitHub sind nicht aktualisiert worden.

Priorität: hoch = möglicher Geheimnisverrat oder erhebliche Funktionsbeeinträchtigung; mittel = falsche Spielzustände, Datenverlust oder merkbare Last; niedrig = begrenzte Robustheits-/Leistungsschwäche.

## A. Direkt aus dem ursprünglichen Code belegbare Befunde

| Nr. | Schwere | Datei / Funktion (ursprüngliche Zeilen) | Befund und Auslöser | Korrektur / Status |
|---|---|---|---|---|
| A1 | hoch | Browser: `read`, `handle`, `start` (1967–2007, 2483–2498) | Vor Empfang eines Schlüssels werden Nutzdaten angenommen. Eine passende, nicht authentisierte Chatnachricht beim Start kann den Verbindungszustand verfälschen. | Patch 02 verlangt den passenden Schlüssel sowie eine Flüsternachricht. Keine Schlüsselannahme bei falschem Nonce; bei Schlüsselwechsel Zeitstempel/Pakete zurücksetzen. Echtes Chat-Markup und Wiederverbindung prüfen. |
| A2 | hoch | Mod: `overlaySig`, `syncOverlay`, `sendTo` (457–480) | Der echte erste Initiativeeintrag bestimmt auch die Spielersignatur. Verdeckte Züge können zusätzliche Nachrichten auslösen. | Patch 01 vergleicht den freigegebenen Modellinhalt je Empfänger ohne laufende Restzeit. **Teilkorrektur**: globaler Rundenzähler, öffentliche Zughistorie und Bedienbarkeit können weiterhin indirekte Hinweise geben. |
| A3 | hoch | Mod: `relayTrail`, `relayPing`, `plainPing` (1717–1744) | SL-Pointer/Ping auf separater Seite wird an Spieler auf anderen Seiten gesendet; Browser blendet nur die Darstellung aus. | Patch 01 prüft Seitenberechtigung von Absender und Empfänger einschließlich Ersatz-Ping. Test mit aufgeteilter Gruppe. |
| A4 | mittel | Mod: `readModel`, `overlayList` (215–241, 439–443) | Fremde Token-ID bzw. vollständiger eigener Initiativeeintragsname steckt in `key`, obwohl `id` geleert ist. | Patch 01 nutzt einen vom Originalnamen/der ID getrennten Anzeigeschlüssel. **Teilkorrektur**: gemeinsamer laufender Anzeigeschlüssel kann über getrennte Gruppen hinweg Zählerlücken aufweisen; Schlüsselverwaltung langfristig begrenzen. |
| A5 | mittel | Mod: `addEntry`, `touch`, `journalRev`, `onLoot` (1317, 1409–1428, 1575–1610) | Gemeinsame Journal-/Beutenummern und Revisionen können nach geheimen Änderungen bei späteren öffentlichen Vorgängen Lücken zeigen. Lücken sind kein eindeutiger Beweis für einen geheimen Eintrag. | **Offen**: separate öffentliche Revisionen und undurchsichtige Kennungen, ohne bestehende gespeicherte IDs umzudeuten. Erfordert Migrations- und Protokollkonzept. |
| A6 | hoch | Mod: `mayAdvance`, `rollConc`, `onDeath`, `toggleAct` (1232–1239, 683–699, 780–819) | Bei zuvor sichtbarer eigener, danach verdeckter Figur fehlt einigen Befehlen die Sichtbarkeitsprüfung. `all` wird unterschiedlich behandelt. | Patch 01 zentralisiert Kontrolle und Seitensicht, prüft erneut nach asynchronem Rettungswurf. **Teilkorrektur**: `all`-Semantik, frühere Wurfkennungen und Meldungen bei nicht mehr vorhandenem Wurf gesondert testen. |
| A7 | mittel | Mod: `onJournal`, `sendJournal` (1329–1333, 1466–1487); Browser: `readJournal` (1556–1574) | Unvollständige Pakete bleiben gespeichert; Angaben und Stücklänge nicht ausreichend begrenzt; wiederholtes Laden großer Journale verursacht Chatlast. | Beide Patches begrenzen Stücke, Konsistenz und Alter. Browser max. acht offene Pakete. Mod räumt bei neuem Eingang/Abmeldung auf. **Offen**: Rate-Limit für vollständigen Journalabruf und maximale Gesamtgröße der Ausgabe. |
| A8 | mittel | Mod: `changeEntry`, `onLoot` (1442–1463, 1575–1592) | Verlängern eines Eintrags oder Teilen eines Stapels kann 2 Mio. Journalzeichen bzw. 400 Beutezeilen überschreiten. | Patch 01 prüft beide Grenzen vor Änderung. |
| A9 | mittel | Browser: `saveJot`, `openEditor/save`, `sendPack`, `say` (1288–1297, 1530–1535, 1240–1244, 1940–1950) | Notiz wird geleert bzw. Erfolg gemeldet, bevor die Mod Speicherung bestätigt. Bei vollem Journal, fremder Sperre oder nicht verfügbarem Chat kann Text verloren gehen. | **Offen**: Paket-ID als Speicherbestätigung nutzen, Entwurf bis zur bestätigten Speicherung behalten; Fehler und Zeitüberschreitung anzeigen. Beide Skripte und Test-Bridge ändern. |
| A10 | mittel | Mod: `fixArea`, `changeHp`, `hitAtZero`, `loseConc` (920–947, 637–654, 742–750) | „Alles zurücknehmen“ stellt TP wieder her, aber nicht verlässlich verlorene Konzentration oder Todesrettungsfolgen. | **Offen**: Folgezustände pro Schadensvorgang speichern und konfliktbewusst zurücknehmen; alternativ eindeutig als reine TP-Korrektur kennzeichnen. |
| A11 | mittel | Mod: `onChat`, `rollInitiative` (1843–1861, 1024–1061) | Mehrere Anfragen vor asynchronem Bogenlesen können denselben Token erneut würfeln. | Patch 01 reserviert ausstehende Würfe, gibt Reservierung in finally frei und prüft Rechte sowie vorhandenen Eintrag vor Schreiben. |
| A12 | mittel | Browser: `solveView`, `refreshView`, `needView`, `paint` (812–872, 993–1034) | Kartenumrechnung mehrfach je Animationsbild und bei unklarer Zuordnung bis zu 9000 Token-Paare je Suche. | Patch 02 nutzt eine Umrechnung je Bild, verwirft Spuren bekannter fremder Seiten. Tatsächlicher Leistungsgewinn nicht gemessen. |
| A13 | niedrig | Browser: `setPicture`, `render` (1765–1798, 1875–1880) | Porträt-Ladeversuche laufen nach Entfernen weiter; späte Bilder können ältere Ladeversuche überschreiben. | Patch 02 macht die Ladegeneration ungültig und ignoriert verspätete Ergebnisse. Ein bereits geplanter Timer oder laufender Netzwerkabruf wird nicht aktiv abgebrochen. |

## B. Plattformabhängige Risiken / Vermutungen

| Nr. | Schwere | Datei / Funktion | Befund, Auslöser, Vorschlag |
|---|---|---|---|
| B1 | hoch | Mod: `address`, `tell` (414–430) | Namensbasierte Flüsternachrichten und veralteter Namenscache. Bei Namensgleichheit kann die Zustellung falsch sein; Roll20-Verhalten offen. Patch 01 prüft Namenskonflikte ohne Cache; mehrdeutige private Spieleradresse pausiert. In echter Testkampagne verifizieren. |
| B2 | hoch | Mod: `fightPage`, `isHidden`, `readModel`, `targets` (176–244, 982–994) | Globale Seitenausnahme statt Empfängersicht; tatsächliche Sicht durch Nebel/Licht nicht modelliert. Patch 01 filtert nach individueller Seite und Ebene, auch bei Aktionen. **Teilkorrektur**: globale Marker-, Runden- und Ansagelogik sowie getrennte Gruppen umfassend prüfen. Keine Nebel-/Sichtliniengarantie. |
| B3 | hoch | Mod: `setPin`, `pinLook` (1376–1401) | SL-Pins besitzen öffentliche Detailfelder. Ob Roll20 diese unabhängig ausliefert, ist offen. Patch 01 setzt neue SL-Pins einschließlich Detailfelder restriktiv. Bestehende SL-Pins mit alten Werten benötigen eine gesonderte sichere Migration. |
| B4 | mittel | Mod: `readSheet`, `saveBonus`, `rollSave` (997–1006, 709–731) | Bei Fehler/Timeout kein Legacy-Fallback; fehlender Rettungsbonus wird als 0 mit Hinweis gerechnet. Patch 01 ergänzt Fallback. Feldnamen, Übungsbonus und beide echten Bögen verifizieren. Entscheidung für fehlenden Bonus bleibt offen. |
| B5 | mittel | Browser: `fit`, `showClock`, `showDesk`, `start`; Mod: `safeDraw`, `syncOverlay`, `ringTick` | Timer und wiederholte Layout-/Datenarbeit, teils trotz unveränderter Anzeige. Patch 01 erzeugt nun pro Empfänger ein Modell; das kann zusätzliche Serverarbeit verursachen. CPU-Last getrennt messen; danach optimieren (T5). Keine Behauptung, T5 sei erledigt. |
| B6 | niedrig | Browser: `okUrl`, `setPicture` (1761–1798) | AWS-Domainfreigabe sehr weit. Ob fremde Bildadressen in echten Token-Feldern zulässig sind, offen. Offizielle CDN-Quellen verifizieren und gegebenenfalls einschränken. |

## Gezielte Abnahmetests

1. Vor dem Schlüsselaustausch eingefügte Nachricht und normaler öffentlicher Chat dürfen den Modellzustand nicht ändern. Gültige geflüsterte Schlüsselantwort mit passendem Nonce, danach Nachricht mit passendem Schlüssel: Anzeige funktioniert. Falscher Schlüssel, falscher Nonce und Schlüsselwechsel prüfen. Bestehende UI-Testattrappen müssen jetzt authentisierte Nachrichten simulieren, nicht die Sicherheitsprüfung abschalten.
2. Verdeckte Züge: keine neue Spielermodell-Nachricht bei vollständig unverändertem öffentlichem Zustand. Rundenwechsel, Timer und Weiterschalten an verdeckten Zügen separat prüfen. `next` zeigt im Kandidaten die öffentlich sichtbare Zugberechtigung; die Mod erlaubt Weiterschalten nur für die tatsächlich sichtbare, kontrollierte Figur. Bei verdecktem Zug kann der sichtbare Knopf folglich ohne Wirkung bleiben; diese UX-/Sicherheitsabwägung mit dem Nutzer abstimmen.
3. Getrennte Gruppen: pro Spieler nur Tokens seiner Seite; SL-Pointer/Ping von fremder Seite nicht zustellen. Fremde Seite durch Spieler nicht adressierbar; keine Umgehung durch Ersatz-Ping. Sichtbarkeit von SL-Pins im echten Jumpgate prüfen.
4. Berechtigungen bei `all`, mehreren Besitzern, verdeckten eigenen Tokens und Rechtewechsel während Bogenlesen. Keine doppelten Initiativewürfe; NPC- und Spieler-Würfelmeldungen korrekt erhalten (der Kandidat versendet einzelne Meldungen statt Sammelmeldung). Prüfen, ob zusammengefasste Meldungen wieder beibehalten werden sollen.
5. Journal-Paketgrenzen, ungültige Paketnummern, widersprüchliche Stückzahl, abgebrochene Übertragung und legitime große Journale. Beim Beutestapel am Grenzwert Teilung ohne Datenverlust verweigern. Journalbearbeitung am Gesamtlimit verweigern.
6. Porträt entfernen, während Bild lädt; späte Ladeereignisse und Bildwechsel. Gleichzeitige Pointer/Pings: eine Kartenumrechnung je Animationsbild, Bildrate und CPU tatsächlich messen.
7. Regression: `npm test` inklusive Audit-Ausgaben, Jumpgate/alter Tisch, D&D 2014/2024; danach separater Praxistest. Bereits gemeldete Tests aus HANDOVER nicht als Tests dieser Kandidaten zählen.

## Unverändert zu erhalten

`state.IniLeiste`, bestehende persistente Inhalte, Marker-/Nachrichtenpräfixe, Tampermonkey `@grant none`, deutsche UI, zweigeteilte Architektur, keine Kartenleiste, Standard-Icon-Set Abenteuer in Weiß, keine neue externe Bibliothek oder Serververbindung. Keine Änderung an Medien oder Archiv. Keine Installation oder Zusammenführung in main ohne Nutzerfreigabe.
