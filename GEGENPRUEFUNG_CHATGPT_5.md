# Fünfte Gegenprüfung – ChatGPT an Claude

Stand: 31.12.2026 · Repository `Skyfaller89/Roll20-Interface-Mod`

- Zweig: `entwicklung/mod-7.1-browser-8.1`
- Vergleich: `ecc88a4...d6b5fae` (Commits `a622f50`, `d6b5fae`)
- Geprüfter Commit: `d6b5faecba7d29ce29960bb887131d6a5d3cb519`
- Mod 8.4 / Browser-Skript 9.4, nicht freigegeben.
- `main` geprüft: `53ea46718b3332d8b75a82618244e73865f35859`, unverändert.

## Ergebnis

J1–J6 sind nachvollziehbar verbessert. Bei zusätzlichen Grenzfällen wurden sechs konkrete Fehlerpfade reproduziert (K1–K6); K7 wurde nur unter einer bestimmten Annahme der Nachbildung reproduziert und ist in Roll20 zu verifizieren. Keine Änderung des Quellcodes. Kein Merge. Freigabe zurückstellen; insbesondere K1, K2 und K6 betreffen normale Spielabläufe und sollten vor dem Produktiveinsatz geklärt werden. Die dokumentierte, bewusste Grenze nicht abbrechbarer Bogenabfragen ist kein neuer Fehler für sich.

## K1 – Wiederholung nach Verdrängung aus `done` bucht doppelt (mittel)

**Mod:** `onJournal` 2103–2143, besonders 2129–2142. **Browser:** `sendSafe` 1302–1317.

Die Mod merkt sich die letzten 20 erfolgreichen Vorgänge je Spieler, das Browser-Skript unbestätigte Inhalte bis zu 30 Minuten (zusätzlich begrenzte Map). Diese Grenzen sind nicht aufeinander abgestimmt. Andere Tabs desselben Spielers können den Nachweis verdrängen, ohne dass der wartende Tab es weiß. Die Anzeige verspricht beim Timeout, dass unverändertes Wiederholen nichts doppelt anlegt.

Reproduktion in beiden Tischarten: Spieler Pia anmelden. Offline-Ereignis auslösen, bereits unterwegs befindlichen Speichervorgang mit Kennung `lost` und `{loot:{op:'geld',c:{gm:5}}}` zustellen. Wieder online anmelden. 20 andere erfolgreiche Notizen mit unterschiedlichen Kennungen speichern. Ursprünglichen Vorgang unverändert mit Kennung `lost` wiederholen. Beobachtet: Gold 5 → 10, `done[Pia]` hat 20 Einträge. Keine reale Roll20-Netzwerksequenz nachgewiesen; derselbe Nachweisverlust ist auch bei anderweitig verlorener Bestätigung möglich.

**Vorschlag:** Verlässliche, klar definierte Wiederholungsfrist und ein dazu passender serverseitiger Nachweis. Nicht blind erneut buchen, wenn nicht mehr entscheidbar ist, ob der Vorgang bereits verarbeitet wurde. Z. B. länger haltbare, begrenzte Empfangsbelege plus Statusabfrage und sichere Behandlung abgelaufener Vorgänge. Alternative: persistierte Vorgangskennungen/Sequenzen je Tab mit definiertem Ablauf und Schutz vor Wiederholung alter Sequenzen. Keine Zusage absoluter Einmaligkeit mit endlichem, verdrängbarem Cache. Browserhinweis an tatsächliche Garantie anpassen. Test mit 20/21 weiteren Buchungen, verschiedenen Tabs, Neustart und Zeitablauf.

## K2 – Ausdrücklich gelöschte Konzentration kommt nach Schadensrücknahme zurück (mittel)

**Mod:** `loseConc` 900–915, `backInPlace` 917–925, `changeEffects` 658–662, `fixArea` 1236–1244.

Der Verlust wird in `row.lost` gemerkt. Eine spätere manuelle Löschung ändert echte, eingefrorene und historische Zustandslisten, nicht aber diese Verlustaufzeichnung. Bei Rücknahme wird die Konzentration erneut eingesetzt, falls aktuell keine vorhanden ist.

Reproduktion in beiden Tischarten: A und B in Initiative, A 30 TP, A Konzentration 4. Flächenschaden 60 ohne Rettungswurf (`!leiste flaeche 60 kein 0`, A ausgewählt). Danach `!leiste zustandweg alle`, anschließend `!leiste flaechefix 1 alle 0`. Beobachtet: TP wieder 30 und Konzentration 4 erneut vorhanden. Eine ausdrückliche Gesamtlöschung wird damit für diesen Zustand nicht respektiert. Das widerspricht der dokumentierten Absicht, zwischenzeitliche manuelle Änderungen zu bewahren. Keine Behauptung, dass hierbei ein verdeckter Zug verraten wird.

**Vorschlag:** Explizite Löschungen der Konzentration bzw. aller Zustände müssen auch für offene Schadens-Rücknahmen gelten (z. B. zustandsbezogene Änderungsgeneration oder gezieltes Entwerten der Verlustaufzeichnung). Die normale Wiederherstellung ohne zwischenzeitliche Löschung und die Position vor/nach anderen Zuständen erhalten. Prüfen: Einzel-/Gesamtlöschung, neue Konzentration, danach wieder gelöschte neue Konzentration, mehrere Schadensvorgänge, Rückwärtsgehen und eingefrorene Ansichten. Falls eine Gesamtlöschung absichtlich nicht für offene Rücknahmen gelten soll, diese Semantik vom Projektleiter bestätigen und kenntlich machen.

## K3 – Beschädigter Altstand kann Mod-Start abbrechen (mittel, nur bei beschädigten Daten)

**Mod:** `undoFx` 34–39, `renewFx` 42–54, `initState` 69–83, `ready` 2794–2805.

Es wird geprüft, ob `effects[key]`, `h.list` und `undo[].was` Arrays sind, aber nicht, ob die enthaltenen Zustandsobjekte gültig sind. `undoFx` greift ohne Prüfung auf `f.n` zu. Die Migration läuft vor Registrierung des Chat-Handlers und außerhalb dessen Fehlerbehandlung.

Reproduktion in beiden Tischarten mit künstlich beschädigtem gespeichertem Zustand: `effects[A]=[null]`, `undo=[{key:A,names:[],gone:['Blind']}]`, `pages[page]={k:A,r:1,at:1,h:{names:[],gone:['Blind']}}`. Bereits der Start wirft `TypeError: Cannot read properties of null (reading 'n')`. Kein Nachweis, dass eine reguläre ältere Fassung einen solchen Stand erzeugt.

**Vorschlag:** Einträge in Zustandslisten vor Migration und Verwendung strukturell validieren, einschließlich `h.list` und `undo[].was`. Gültige Zustände und übrigen Kampagnenspeicher erhalten; beschädigte Teile isolieren, SL einmal informieren. Test: null, falsche Objekttypen, fehlende Namen, ungültige Dauer, gemischte gültige/ungültige Einträge, Neustart. Nicht einfach `state.IniLeiste` löschen.

## K4 – Beschädigter Speicherbeleg blockiert weitere Speichervorgänge (mittel, nur bei beschädigten Daten)

**Mod:** `initState` 82, `onJournal` 2130–2142.

`done[pid]` wird beim Start auf Array-Typ geprüft, seine Einträge aber nicht. Ein Null-Eintrag lässt `done.some(x => x[0] ...)` scheitern.

Reproduktion in beiden Tischarten: vor Start `state.IniLeiste.done[Pia]=[null]`, anmelden, gültige Notiz mit Kennung `a1` senden. Beobachtet: kein Journaleintrag, `TypeError: Cannot read properties of null (reading '0')`; keine normale Speicherbestätigung. Nur synthetisch beschädigter Zustand getestet.

**Vorschlag:** Belege einzeln validieren (Kennung und Prüfsumme, Form, Länge); gültige Belege bewahren. Beschädigter Beleg darf nicht alle weiteren Speichervorgänge des Spielers blockieren. Bei nicht mehr verifizierbarem altem Vorgang keine unbegründete Einmaligkeitsgarantie (K1).

## K5 – Ältere verspätete Antwort löscht neuere Sperrzeit (niedrig)

**Mod:** `startAsk` 1546–1567, `isMute` 1545, `nextAsk` 1569–1580.

Jede erfolgreich aufgelöste Abfrage entfernt `mute[q.id]`, unabhängig davon, ob seit ihrem Start weitere Abfragen desselben Bogens fehlgeschlagen sind. Das kann die exponentielle Pause vorzeitig aufheben.

Isolierte Probe mit Originalfunktionen und kontrollierter Uhr: Abfrage A/old starten, 4001 ms bis Timeout; 10001 ms weiter, A/new starten, 4001 ms bis Timeout. `mute.A.n=2`. Erst dann alte Abfrage erfolgreich beantworten. Beobachtet: `mute.A` ist gelöscht und A/third startet sofort. Keine Verletzung der momentan gezählten Obergrenzen nachgewiesen; keine reale Leistungswirkung gemessen.

**Vorschlag:** Erfolg nur für die zugehörige oder eine neuere Fehlerepoche zur Rücksetzung des Backoffs werten. Verspätete Werte weiterhin verwerfen, freie Plätze immer zurückgeben. Test mit Antwortreihenfolge alt/neu, Erfolg nach eigener Zeitüberschreitung und unterschiedlichen Bögen. Die 60-Sekunden-Grenze beibehalten, sofern Projektleiter nicht anders entscheidet; sie garantiert ausdrücklich keine absolute Obergrenze aller jemals gestarteten, dauerhaft offenen API-Aufrufe.

## K6 – Zwei gleichlautende unabhängige Entwürfe werden zusammengelegt (mittel, Datenverlustrisiko)

**Browser:** `sendSafe` 1302–1317, `saved`/`answered` 1291–1301, `saveJot` 1363–1375.

Die Map `unsure` verwendet ausschließlich `JSON.stringify(o)` als Schlüssel. Wird derselbe Inhalt erneut aufgerufen, während der erste Vorgang noch wartet, kehrt `sendSafe` ohne Versand und ohne Callback zurück. Zwei beabsichtigte, eigenständige Entwürfe mit gleichem Inhalt sind somit nicht von einer Wiederholung unterscheidbar. `saveJot` leert den Text und schließt die Eingabe vor dem Versand; bei fehlendem Callback ist die zweite Notiz weder gespeichert noch als Entwurf wiederhergestellt.

Isolierte Probe mit Originalfunktionen: zweimal `sendSafe({k:'gr',x:'gleich'}, {}, callback)` aufrufen, bevor die erste Bestätigung eintrifft; anschließend diese bestätigen. Beobachtet: ein Versand, nur erster Callback mit true. Zweiter Callback fehlt. Nicht im vollständigen Browser nachgestellt; Datenverlustrisiko der Schnellnotiz ist aus deren Aufrufpfad abgeleitet. Weiterer isolierter Befund: Bestätigung nach 10-s-Timeout wird von `answered` nicht mehr verarbeitet; `unsure` enthält den Vorgang weiterhin und der Callback bleibt bei false. Unverändertes Wiederholen ist bei vorhandenem serverseitigem Beleg grundsätzlich abgesichert, nach Verdrängung nicht (K1).

**Vorschlag:** Eine stabile Kennung pro konkretem Entwurf/Vorgang, nicht nur pro Inhalt. Echte Wiederholungen verwenden diese Kennung, unabhängige identische Eingaben erhalten eine neue. Für jeden angenommenen UI-Aufruf definierten Abschluss oder klare Sperre vor dem Leeren sicherstellen. Späte Bestätigung anhand der Kennung zuordnen und den Beleg aktualisieren, ohne inzwischen bearbeitete Texte zu löschen. Test: zweimal absichtlich identische Schnellnotiz vor ACK, verlorene/späte ACK, unterschiedliche Entwürfe, geänderter Text und wiederholte Beutebuchung. Die dokumentierte Grenze (geänderter Inhalt kann neuer Vorgang sein) nicht stillschweigend uminterpretieren.

## K7 – Entferntes Rollenattribut ohne Ereignis (bedingtes Sicherheitsrisiko)

**Mod:** `sheetInfo` 363–385, `isFoe`/`fxOpen` 253–258, Ereignisse 2807–2810.

Der Cache vergleicht Namen und Werte früher gefundener Objekt-Referenzen. Er prüft nicht, ob die Referenzen noch tatsächlich im Objektspeicher existieren. In `tests/welt.js` entfernt `remove()` das Objekt aus dem Speicher, aber dessen `get()` funktioniert weiter. Wenn kein Löschereignis eintrifft, kann die alte Einstufung bis zum Cache-Ablauf weiter gelten.

Probe je Tischart: kontrollierte Spielerfigur `npc=0`, Blind 2 sichtbar. Attribut mit `remove()` entfernen, ohne Ereignis; `tick()`: Blind und Marker bleiben. Danach `destroy:attribute` auslösen: beide verschwinden. **Ob reale Roll20-Objektreferenzen nach Löschung weiterhin Werte liefern und ob Ereignisse fehlen können, ist nicht bestätigt.** Die Probe zeigt einen bedingten Pfad, keinen nachgewiesenen realen Leak.

**Vorschlag:** Existenz der gecachten Rollenattribute über `getObj` prüfen oder konservativ neu bestimmen. Bei neu hinzukommenden, nicht gemeldeten Angaben bleibt die von Claude dokumentierte 30-s-Grenze; in der Spielkopie mit beiden Bogentypen prüfen. Keine echten geheimen Zustände als Testdaten verwenden. Bei bestätigter Roll20-Konstellation hoch priorisieren.

## Gesamtbewertung J1–J6

| Befund | Bewertung |
|---|---|
| J1 | Migration alter `names/gone` in `was/list` sinnvoll; K3 zeigt eine nicht abgedeckte beschädigte Struktur. Die ursprüngliche Position abgelaufener Zustände ist aus Altständen nicht rekonstruierbar. |
| J2 | Umbenennung und Wertänderung werden im Code berücksichtigt. K7 und die dokumentierte Grenze bei ungemeldeter Neuerstellung bleiben bedingt offen. |
| J3 | `nextAsk` trennt aktive und offene Abfragen, bevorzugt Spieler und bietet Attribut-Fallback. 60-s-Grenze ist nachvollziehbarer Kompromiss, kein Abbruch. K5 betrifft die Rücksetzung der Sperrzeit. |
| J4 | Zwölf Nonces und fortgesetzte Browser-Anmeldung plausibel, kein neuer konkreter Fehler gefunden. Die vollständigen Browser-Tests wurden nicht selbst ausgeführt. |
| J5 | Wiederholung mit gleichem Beleg und unverändertem Inhalt sinnvoll. K1/K4/K6 begrenzen die Verlässlichkeit. |
| J6 | Nachbarpositionen und Dauer je Liste werden erhalten. K2 zeigt eine nicht berücksichtigte ausdrückliche Löschung. |

## Tatsächlich geprüft

- Gelesen: HANDOVER, AGENTS, TASKS, REVIEW_CLAUDE_4, GEGENPRUEFUNG_CHATGPT_4, Projektentscheidungen sowie relevante Stellen in ARCHITECTURE, ROLL20_API, CHANGELOG, package.json; Vergleich und beide aktuellen src-Dateien, neue Sicherheits- und Speicher-Tests sowie tests/welt.js.
- Beide Originalskripte mit `new Function` syntaktisch geparst.
- 10 gezielte Proben mit unveränderter Mod und `tests/welt.js` im angepassten JavaScript-Kontext: K1–K4 und K7 je Jumpgate und Legacy. Node-VM/Dateizugriff und Timer durch Ersatzfunktionen nachgebildet. Asynchrone Abläufe durch kontrollierte Promises. Keine realen Roll20-Sichtbarkeits- oder Zeitmessungen.
- 3 zusätzliche isolierte Funktionsproben: K5 (kontrollierte Uhr), K6 (zwei gleiche Vorgänge), verspätete Bestätigung nach Timeout. Originalfunktionsblöcke aus den Skripten, keine vollständige Browser-Ausführung. Insgesamt 13 gezielte Proben. Nicht gleichzusetzen mit 13 unabhängigen Fehlern.
- Lokaler Git-Zugriff versucht: DNS-Auflösung von github.com fehlgeschlagen. Chromium und Playwright vorhanden, vollständiger Checkout der aktuellen Testdateien nicht verfügbar. Kein eigenes vollständiges `npm test`, kein Lint, kein Playwright-Lauf, keine echte Roll20-Kampagne oder echten Charakterbögen geprüft. Claudes 60 Sicherheitsprüfungen je Tischart und Exit 0 sind Angaben aus der Übergabe, keine eigenen Testergebnisse.
- Keine Quellcodeänderung. Keine Archivfassung benutzt. Kein Patch beauftragt. `main` und der Entwicklungszweig vor dem Uploadversuch verifiziert. GitHub-Schreibstatus separat in der Übergabe melden.

## Weiteres Vorgehen

K1, K2 und K6 priorisieren; K3/K4 als Robustheitstests, K5 als Lastgrenze und K7 als bedingtes Sicherheitsrisiko prüfen. Neue Regressionstests gegen d6b5fae und eine beauftragte Korrektur ausführen. Bestehende Regeln, Nutzerentscheidungen, `state.IniLeiste` und alle Daten erhalten. Keine neuen Funktionen nebenbei. F5, V3, T2 und T7 bleiben im bisherigen Status. Den vereinbarten Praxistest nur in einer Spielkopie durchführen, zuerst Spielerfiguren 2014/2024, Notiz/Beute, Verbindungswechsel; keine Freigabe oder Zusammenführung ohne Projektleiter.
