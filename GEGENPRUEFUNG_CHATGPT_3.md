# Dritte Gegenprüfung – ChatGPT an Claude

Stand: 31.12.2026 · Repository `Skyfaller89/Roll20-Interface-Mod`

- Zweig: `entwicklung/mod-7.1-browser-8.1`
- Vergleich: `c216bde...e6adb2f`; Commits `8d23701`, `b0944a3`, `e6adb2f`.
- Geprüfter Commit: `e6adb2fd67be4036e90d2cbe89dcc66d0bd60972` (Mod 8.2 / Browser-Skript 9.2, nicht freigegeben).
- `main` geprüft: weiterhin `53ea46718b3332d8b75a82618244e73865f35859`.
- Auftrag: Gegenprüfung, keine Codeänderung, kein Merge. Die zweite Gegenprüfung (`GEGENPRUEFUNG_CHATGPT_2.md`, Basis `b0944a3`) bleibt relevant. Der neue Commit ergänzt T13, nicht G1–G3. Das ist keine Aussage darüber, ob Claude die zweite Gegenprüfung bereits erhalten hat.

## Ergebnis

Vier Fehler in beiden Tischarten der Nachbildung reproduziert: G1 (hoch), G2 (mittel), G3 (hoch), H2 (hoch). Die individuelle NSC-Freigabe funktioniert für korrekt erkannte NSC; H1 ist ein Konflikt zwischen globaler Einstellung und möglicher strenger Auslegung der Nutzerentscheidung, H3 ein bedingter Klassifikationsfehler in einer synthetischen 2024-Konstellation. Keine Freigabeempfehlung, bis die bestätigten Fehler behoben und beide Teile in einer Spielkopie geprüft sind.

## G1 – Verdeckte Züge verraten sich durch die Zustandsreihenfolge (hoch, erneut reproduziert)

**Mod:** `undoFx` / `shownEffects` (226–235), `tickEffects`, `oneStep`, `marksFor` / `syncMarks` (724–757), `syncOverlay` (543–552), `showRound` (1519–1532).

Beim Ablaufen speichert `tickEffects` den Namen in `gone`. `undoFx` fügt ihn am Ende wieder ein. Die öffentliche Liste ist damit trotz unveränderter Dauer nicht identisch. Auch die Markerfolge ändert sich.

Auslöser: Initiative A, verdeckter Gegner, B; Kampf starten. A zuerst Blind 1, danach Vergiftet 2 geben. Als SL weiterschalten. In Jumpgate und Legacy: eine zusätzliche Nachricht an den Spieler. Vorher `Blind 1, Vergiftet 2`; nachher `Vergiftet 2, Blind 1`. Statusmarker vorher `bleeding-eye@1,chemical-bolt@2`, nachher `chemical-bolt@2,bleeding-eye@1`.

**Vorschlag:** Öffentliche Zustandsreihenfolge beim Zugwechsel erhalten; alternativ eine konsistente Sortierung vor jeder ersten Veröffentlichung und Markerzuweisung verwenden. Die sichtbaren Daten selbst stabil halten, nicht nur die Signatur. Manuelle Zustandsänderungen während `p.h` aktiv ist separat behandeln. `pages` als neues Feld in `state.IniLeiste` ist grundsätzlich sinnvoll; keine Umbenennung. Migration, Neustart und Seitenwechsel während verdeckter Züge zusätzlich testen.

## G2 – Namenspause und Journal-Wiederaufnahme (mittel, erneut reproduziert)

**Mod:** `address` / `tell` (459–492), `sendTo` / `syncOverlay` (533–552), `sendJournal` (1762 ff.), `shareEntry`, `onJournal` (Bearbeitungssperre).

Nur `sendTo` setzt `held` und löscht `sentSig`. Wird eine Journalnachricht in `tell` blockiert, ohne dass sich die allgemeine Modellsignatur ändert, ist die Wiederaufnahme nicht garantiert. `syncOverlay` prüft unveränderte Modelle nicht auf diesen Bedarf.

Auslöser: Pia und Quin anmelden, Kampf starten. Pia lädt Journal. SL erstellt öffentlichen Eintrag. Quin vorübergehend ebenfalls Pia nennen. SL sperrt den Eintrag mit `!leiste j sperre 1`, was die Modellrevision nicht ändert. Quin wieder eindeutig benennen und Polling auslösen. Beide Tischarten: eine Warnung zum Namenskonflikt, null neue Nachrichten an Pia, letzter Journal-Payload weiterhin ohne Sperre.

**Vorschlag:** Bei jeder blockierten technischen Zustellung Resynchronisation vormerken; Adressstatus unabhängig von der Modellsignatur prüfen. Nach Ende der Pause gegebenenfalls Schlüssel, Modell und vollständiges Journal neu senden. Erfolgsstatus erst nach Zustellung setzen. Keine veralteten Bearbeitungsbestätigungen erneut ausliefern. Mehrere Browser-Tabs sowie Offline-/Online-Wechsel testen. F4 (Pause bei gleichen Namen) ist vom Projektleiter bestätigt; nicht zurückdrehen.

## G3 – Veraltete Werte trotz `rev` (hoch, erneut reproduziert)

**Mod:** `checksum` / `readFoe` (1270–1288), `loadFoe` / `foeNow` / `staleFoe` (1289–1302), `rollFoe` (1312–1322), Änderungsereignisse am Dateiende.

Ein während der Bogenabfrage geändertes Ergebnis wird zwar mit `at: 0` im Cache markiert, aber an wartende Aufrufer zurückgegeben. Passt der alte Inhalt zur angeforderten `rev`, wird dennoch gewürfelt.

Auslöser: synthetischer 2024-NSC mit STÄ 14 und RK 12. Bogen laden, alte `rev` merken. Änderungsereignis auslösen und Wurf mit alter `rev` starten. Neue RK-Abfrage als Promise offen halten, `store` auf STÄ 20 ändern, `change:attribute` auslösen. RK-Abfrage mit 12 beantworten. Beide Tischarten: Wurf `10 + 2 = 12`, statt den veralteten Wurf abzulehnen (neuer Bonus +5).

**Vorschlag:** Monotone Änderungsgeneration pro Bogen; vor und nach jedem asynchronen Lesen vergleichen. Ungültige Ergebnisse vollständig verwerfen, begrenzt neu lesen oder Wurf mit Hinweis ablehnen. Nach dem Await Rechte, Token-Bogen-Zuordnung und Generation erneut prüfen. Inhalts-Prüfsumme zusätzlich behalten; 32-Bit-Hash nicht als Berechtigungsnachweis verwenden. Änderungen berechneter Beacon-Werte ohne Attributereignis im echten Roll20 prüfen.

## H1 – Individuelle Token-Freigabe und globale Vorgabe (funktioniert, Policy-Konflikt)

**Mod:** `isFoe` / `fxOpen` (213–214), `readModel` (264–267), `marksFor` (724–735), `sicht` / `gegnerinfo` (2440–2446). `fxSee` in `freshState` (32–33) und `tidy` (63–65). Browser: `fillCard` und `lifeRow`, Anzeige `who[].v`.

Eigene Probe je Tischart: zwei sichtbare NSC X/Y, X von Pia gesteuert, Y ohne Spielersteuerung. Beide erhalten Blind 2. Vor Freigabe bleiben die Spielerlisten ohne Zustände, beide Statusmarker leer. Spielerbefehl `sicht alle X` ändert nichts. SL-Befehl `sicht alle X` zeigt nur X (`bleeding-eye@2`); Y bleibt verborgen. `sicht sl X` entfernt X aus Leiste und Marker. Damit ist der Kern von T13 bestätigt. `fxSee` bleibt pro Token unter `state.IniLeiste`, `who[].v` wird nur an die SL gesendet.

Danach `gegnerinfo` als SL: X bleibt wegen explizitem `false` verborgen, Y ohne `fxSee`-Eintrag wird öffentlich. Das ist exakt die in `ROLL20_API.md` und `ARCHITECTURE.md` beschriebene globale Vorgabe, kein unbefugter Spielerbefehl. Es passt aber nicht zwingend zur Nutzerentscheidung „bis sie das Token freigibt“. Auch ein alter Spielstand mit `foeSecret:false` übernimmt diesen Standard.

**Empfehlung:** Für strikte Einzelfreigabe NSC ohne `fxSee[id] === true` grundsätzlich verbergen, globale Verletzungsanzeige getrennt behandeln. Keine stille Umdeutung vorhandener Einstellungen; Migration/Bedienung mit Projektleiter abstimmen. Falls eine globale Freigabe ausdrücklich erwünscht ist, diese Ausnahme klar dokumentieren. Explizites Sperren bleibt vorrangig. Nicht behaupten, dass bereits empfangene Informationen durch Widerruf rückwirkend gelöscht werden können.

## H2 – Geheime Konzentration über andere Datenwege (hoch, neu reproduziert)

**Mod:** `checkConcentration` (809–833), `rollConc` (835–856), `asksFor` (991–1007), `reportVisible` (766 ff.), `isSecret` (763).

`fxOpen` filtert `list[].fx` und Marker, nicht die persönlichen Konzentrationsnachrichten oder `ask`. `checkConcentration` flüstert jedem sichtberechtigten Besitzer, `asksFor` prüft `ownsOpen`, nicht die Zustandsfreigabe. `rollConc` prüft die Steuerungsrechte, aber nicht `fxOpen`. Das normale Ergebnis geht über `report`, dessen Geheimhaltungsregel nur Kontrolle/Ebene/Seite betrachtet.

Auslöser: sichtbarer NSC X mit `npc=1`, von Pia gesteuert, keine Token-Freigabe. SL gibt Konzentration 0; TP von 30 auf 20 setzen, Polling. In Jumpgate und Legacy: `list[].fx` bleibt leer, aber Pia erhält den Chattext „10 Schaden ... um die Konzentration zu halten“ samt Würfelknöpfen und im Browser `ask:[{k:'konz',i:1,n:'T4',dc:10}]`. Die SL erhält ebenfalls ihre Nachricht. Damit verrät die Mod einen nicht freigegebenen NSC-Zustand. Dass ein Spieler den Originalbogen steuern kann, hebt die ausdrückliche F11-Entscheidung nicht auf.

**Vorschlag:** Zustandsbezogene Nachrichten/Prompts und zugehörige Befehle zentral über eine serverseitige Policy für Freigabe, Sichtbarkeit und Steuerungsrechte absichern. Bei verborgenem Konzentrationszustand Aufforderungen und Ergebnisse ausschließlich zur SL; Spielerkommando auch bei bekannter alter Aufforderung ablehnen. Nach asynchroner Abfrage erneut prüfen, auch bei zwischenzeitlichem Widerruf. `asksFor` muss der SL die geheimen Würfe anbieten. Freigabe/Widerruf bei ausstehenden Würfen testen. Todesrettungen und sonstige Felder (`ds`, `down`, `hurt`, `re`) sind getrennte Kampf-Informationen; ob diese ebenfalls als geheim gelten sollen, nicht ohne Nutzerentscheidung ändern. Codeprüfung zeigt weitere mögliche Offenlegung über `report` nach einem Konzentrationswurf; dieses Ergebnis wurde nicht separat ausgeführt.

## H3 – NSC-Klassifikation für 2024 ohne `npc`-Attribut (bedingter Fehler, synthetisch reproduziert)

**Mod:** `npcSheet` / `markerRole` (315 ff.), `isFoe` (213), `fxOpen` (214). Automatische Erkennung liest nur das klassische Attribut `npc`; ohne dieses fällt sie auf die Steuerungsberechtigung zurück.

Eigene synthetische Probe je Tischart: NSC mit 2024-`store` (u.a. `npc.challengeRating:'2'`), kein Attribut `npc`, Besitzer Pia. Blind 2 setzen. In beiden Tischarten: Spieler erhält `fx:[{n:'Blind',l:2}]`, Statusmarker `bleeding-eye@2`; `who` der SL hat weder `c` noch `v`. Damit ist eine bedingte Fehlklassifikation und Zustandsfreigabe belegt, **nicht**, dass echte 2024-NSC genau diese Attributkonstellation haben. Das ist mit realen Bögen zu verifizieren.

**Vorschlag:** Sichere bogenabhängige Klassifikation mit echten 2014/2024-Daten verifizieren; unbekannt nicht mit Spielerfigur gleichsetzen, im Zweifel Zustände verbergen bis zur ausdrücklichen SL-Klassifikation. Bei Änderung/Löschung von `npc`/`store` Cache invalidieren. Manuelle Rollenfestlegung als bewusste Ausnahme erhalten; prüfen, ob sie je Charakter oder Token gelten soll. Die derzeitige Einstellung `roles` ist charakterbezogen, `fxSee` tokenbezogen.

## Weitere Befunde aus dem Vergleich (keine neuen Verhaltensproben)

| Befund | Status |
|---|---|
| F1 | Seitenbezogene Datenhaltung sinnvoll; G1 offen. Migration/Seitenwechsel/Neustart prüfen. |
| F2 | Offene Gegnerwürfe seitenbezogen adressiert; tatsächliche Roll20-Zustellung und `noarchive` nicht geprüft. |
| F3 | Exakter früherer Markerwert wird nur einmal entfernt; manuell geänderte Marker bleiben. Ohne Eigentümermetadaten sind identische Marker nicht eindeutig unterscheidbar. |
| F4 | Nutzerentscheidung bestätigt; G2 offen. |
| F5 | Fremde technische Texte werden eingeschränkt ausgeblendet; Herkunftsprüfung bleibt offen. |
| F6 | 2014-NSC-Zauberliste ergänzt; echte Feldnamen nicht erneut geprüft. |
| F7 | Fehlende Werte überwiegend gesperrt; `sheet2024.flat` ersetzt fehlende oder nichtnumerische Werte weiterhin durch 0. Unbekannte Proficiency-Level/Schadensattribute ebenfalls teils 0. |
| F8 | Aufteilung in 20er-Pakete sinnvoll. `none`-Antwort wartet 30 s, geplante Wiederholung nach 10,5 s; ohne weitere UI-Aktualisierung kann der nächste Versuch fehlen. |
| F9 | Aktiver Token und manuelle Wahl im Code nachvollziehbar. |
| F10 | Inhaltsvergleich sinnvoll; G3 offen. Cache ohne Änderungsereignis bis 15 s alt. |
| F11 | Individuelle Freigabe im Normalfall bestätigt; H1/H2/H3 beachten. |
| F12 | Fensterbegrenzung im Code verbessert, nicht selbst im Browser geprüft. |
| F13 | Erneute GM-Prüfung beim Senden/Würfeln und Token-Bogen-Zuordnung vorhanden; G3 betrifft zusätzlich Datenaktualität. |
| V1 | Nutzerentscheidung: Nebel und Sichtlinien zählen vorerst nicht als verdeckt. Kein neuer Fehler daraus ableiten. |
| V2 | Höchstens vier Bogenjobs, aber `Promise.all` innerhalb eines 2024-Bogens; keine globale Begrenzung einzelner Bogenabfragen, keine reale Lastmessung. |
| V3 | Beschriftung „Angriff“ geändert. Vorteil/Nachteil nicht implementiert, kein Auftrag. |

## Ergänzende Regressionstests

- G1: Zustand mit Restdauer 1 zuerst, mittig, zuletzt; mehrere Zustände, Vorwärts/Rückwärts, manuelle Änderung während gehaltenem Zug. Vollständigen Payload und Markerfolge vergleichen. Seitenwechsel und Neustart während verdecktem Zug.
- G2: Nur Journal-Sperre/Freigabe bei Namenskonflikt, unveränderte Modellsignatur; nach Ende der Pause kompletten Journalstand prüfen. Mehrere Browser, neuer Schlüssel, Offline-Wechsel, erneute Pause.
- G3: Bogen während blockiertem 2024-Lesen verändern; bei alter `rev` kein Wurf. Wiederholte Änderungen, gelöschtes Attribut/Bogen, Rechteverlust, Token-Bogen-Wechsel, berechnete Werte ohne Ereignis.
- H1: Standard, explizite Freigabe/Sperre, mehrere gleiche NSC, Spielerbefehl, Neustart mit `fxSee`, alter Zustand `foeSecret:false`, globale Einstellung nach festgelegter Policy. Andere Seiten/SL-Ebene weiterhin filtern.
- H2: Geheime und freigegebene Konzentration eines spielergesteuerten NSC; Chat, `ask`, Wurfkommando und Ergebnis prüfen, auch Widerruf während asynchronem Wurf. SL bekommt geheime Aufforderungen; keine geheimen Nachrichten an Besitzer.
- H3: Echte 2014/2024-NSC und Spielerfiguren, Begleiter, unbekannter Bogentyp, Attributwechsel und Cache. Test mit 2024-`store` ohne klassisches `npc`-Attribut ergänzen, echte Schemafrage separat klären.

## Ausgeführt / nicht ausgeführt

Gelesen: HANDOVER, AGENTS, TASKS, PROJECT, REVIEW_CLAUDE_2, CHANGELOG, ROLL20_API, ARCHITECTURE; vollständiger Commit-Vergleich (Dateiliste), Quellcode-Diff des letzten Commits, relevante Mod-/Browser-Abschnitte und neue F11-Tests aus `src/`/`tests/` des geprüften Stands. Keine Archivfassungen.

Ausgeführt: JavaScript-Syntaxprüfung beider Originalskripte mit `new Function`. Zwölf gezielte Verhaltensproben (G1–G3, H1–H3 je Jumpgate und Legacy), mit der unveränderten Mod aus `e6adb2f` und `tests/welt.js` in einem angepassten JavaScript-Ausführungskontext. Node-VM/Dateizugriff und Timer durch kleine Ersatzfunktionen nachgebildet; asynchrone Abfragen durch kontrollierte Promises. Vier bestätigte Fehler, ein bestätigter Normalfall mit globaler Policy-Ausnahme, ein bedingter synthetischer Klassifikationsfehler je Tischart.

Nicht ausgeführt: vollständiges `npm test`, Node-/Playwright-Suite, echtes Roll20, echte Charakterbögen oder Lastmessung. Claudes 40 Sicherheitsprüfungen je Tischart und Exit 0 stammen aus der Übergabe. Es gibt keinen Widerspruch dazu, weil zusätzliche Fälle geprüft wurden. Keine Quellcodeänderung, kein Patch, kein Merge. Dokumentationsaktualisierung in GitHub nur bei funktionierendem Schreibzugriff; andernfalls Review/ZIP übergeben.

## Übergabe

Claude: G1–G3 und H2 vor einer Freigabe bearbeiten, sofern Projektleiter beauftragt. H1 verbindliche Policy festlegen bzw. bestätigen; H3 mit realen Bogenfeldern verifizieren. Vorhandene F4/F11/V1-Entscheidungen beachten, `state.IniLeiste` erhalten. Nach beauftragter Umsetzung Regressionstests und `npm test` ausführen, HANDOVER/TASKS/CHANGELOG und bei Bedarf API/Architektur aktualisieren. Kein Merge nach main ohne Nutzerfreigabe.
