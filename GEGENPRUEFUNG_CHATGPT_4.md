# Auftrag an Claude – Gegenprüfung 4 und Korrekturrunde

| Projekt | Stand |
|---|---|
| Repository | Skyfaller89/Roll20-Interface-Mod |
| Entwicklungszweig | `entwicklung/mod-7.1-browser-8.1` |
| Geprüfter Vergleich | `e6adb2f...ecc88a4` |
| Ausgangsversion | Mod 8.3 / Browser-Skript 9.3 |
| Vorgesehene Zielversion | Mod 8.4 / Browser-Skript 9.4 |
| Freigabe | Ausstehend. Kein Merge nach `main`, keine Veröffentlichung. |

Bitte prüfe J1–J6 eigenständig, reproduziere die Befunde und behebe bestätigte Fehler auf dem Entwicklungszweig. Beginne mit J1 und J2, danach J3 und J5. Begründe abweichende Bewertungen mit Codebezug und möglichst einem Gegenversuch. Prüfe vorab den Zweigstand und erhalte alle Änderungen seit ecc88a4.

## Ausgangslage

Beide Skripte der Test-ZIP waren bytegleich mit ecc88a4. In der Nachbildung bestanden 53 Sicherheitsprüfungen je Tischart. Die 13 neuen Prüfungen schlugen gegen e6adb2f auf beiden Tischarten an. Die Gegenprüfung konnte die Browser-Suite wegen fehlendem Chromium nur teilweise durch isolierte Logiktests ergänzen. Ein Praxistest in Roll20 steht aus. Alle folgenden Beobachtungen stammen aus der Nachbildung.

## J1 – Gelöschte Zustände aus Altständen kehren zurück · hoch

Erzeuge mit 8.2 einen Spielstand, in dem eine Spielerfigur „Blind 1“ trägt. Wechsle auf einen verdeckten Gegner, speichere und lade mit 8.3. Führe `!leiste zustandweg alle` und danach `!leiste zurueck` aus. Blind und das Statussymbol blieben sichtbar. Nach dem Zurückgehen stand Blind wieder in den aktiven Zuständen.

Prüfe `freeze`, `shownEffects`, `changeEffects` und `untickEffects`. Berücksichtige alte `names/gone` und neue `h.list/undo[].was`. Prüfe 8.1 und 8.2, Einzel- und Gesamtlöschung sowie Neustart. Erhalte andere Zustände und die sichtbare Reihenfolge, soweit im Altstand rekonstruierbar. Verdecke weiterhin Zugwechsel, Aktionshaken und Uhrzeit.

## J2 – Veraltete Rollenbestimmung nach Umbenennung · hoch

Bei einer spielergesteuerten Figur mit `npc=0` und „Blind 2“ das Attribut in `old_npc` umbenennen. Keine weiteren Rollenhinweise oder Standardwerte setzen. Nach dem nächsten Durchlauf waren Zustand und Symbol noch sichtbar. Erst nach erneuter Ermittlung verschwanden sie. Der Cache läuft bis zu 30 Sekunden.

Prüfe bei Umbenennungen den alten und neuen Attributnamen. Aktualisiere `sheetInfo`, Leiste und Token-Symbole beim nächsten Durchlauf. Teste beide Richtungen, 2014 und 2024, widersprüchliche Angaben sowie ausdrückliche SL-Festlegungen. Bei unklarer Rolle ohne Freigabe bleiben Zustände verborgen. Vermeide wiederholte Rückfragen an die SL.

## J3 – Offene Bogenabfragen nach Zeitüberschreitung · mittel

Zwei Gegnerbögen mit je acht Angriffen laden. Im Test liefert `getSheetItem` ausschließlich dauerhaft offene Promises. Nach 4,2 Sekunden waren acht Aufrufe offen. `Promise.race` gibt den Warteplatz frei, während der ursprüngliche Aufruf offen bleiben kann.

Unterscheide aktive Warteplätze und tatsächlich offene Anfragen. Prüfe, welche Begrenzung die API ermöglicht. Verhindere unkontrolliertes Wachstum und dauerhafte Blockaden. Bevorzuge Spielerwürfe. Teste auch verspätete Antworten und erhalte die Prüfungen von Generation, Rolle, Token und Revision in `loadFoe/rollFoe`. Dokumentiere Grenzen, falls Abbruch und strikte Obergrenze bei gleichzeitigem Fortschritt nicht zusammen möglich sind.

## J4 – Sechs wartende Tabs · niedrig

Während einer Namenspause sechs verschiedene Anmeldekennungen senden. Nach Auflösung der Pause erhielten nur die letzten fünf einen Schlüssel. Prüfe `giveKey`, `hold`, `waiting` und die begrenzten Wiederholungen im Browser. Teste auch eine Pause über den letzten Anmeldeversuch hinaus. Ermögliche eine verlässliche Wiederanmeldung bei begrenztem Speicher. Dokumentiere eine bewusst gewählte Obergrenze.

## J5 – Doppelte Journaleinträge nach Verbindungsabbruch · mittel

Spieler anmelden, Journal laden und Offline-Ereignis auslösen. Dann einen bereits unterwegs befindlichen Speicherbefehl simulieren. Nach Wiederverbindung denselben Inhalt mit identischer Kennung erneut senden. In der Nachbildung entstanden zwei Einträge. Ob Roll20 diese Ereignisfolge tatsächlich liefert, ist offen.

Prüfe `onJournal`, `hold`, `sendJournal` und die Vergabe der Kennungen im Browser. Bereits erfolgreich verarbeitete Vorgänge sollen bei Wiederholung eine Bestätigung erhalten und keine zweite Änderung auslösen. Prüfe Beute, getrennte Spieler und Tabs, mehrteilige Texte und verlorene Bestätigungen. Behalte Entwürfe bis zur Bestätigung und begrenze den Speicherbedarf. Erhalte den Annahmestopp während der Namenspause.

## J6 – Reihenfolge nach Rücknahme von Flächenschaden · niedrig

„Konzentration 4“ vor „Blind 3“ setzen. Auf einen verdeckten Gegner wechseln, durch Flächenschaden die Konzentration verlieren und den Schaden vollständig zurücknehmen. Anschließend stand Blind vor Konzentration. Die Laufzeiten stimmten. Eine Offenlegung des verdeckten Zuges wurde dabei nicht nachgewiesen.

Prüfe `loseConc` und die Rücknahme über `changeEffects`. Erhalte die Position in tatsächlicher und sichtbarer Liste. Bewahre zwischenzeitliche manuelle Änderungen und eine neu begonnene Konzentration.

## Tests und Abnahme

- Ergänze je bestätigtem Fehler einen dauerhaften Regressionstest. Führe ihn zuerst gegen ecc88a4 und dann gegen die Korrektur aus. Dokumentiere jeweils das beobachtete Ergebnis. Schwäche keine bestehenden Prüfungen ab.
- Prüfe Jumpgate und alten Tisch, beide Bogengenerationen, mehrere Seiten und Spielergruppen, Vorwärts- und Rückwärtswechsel sowie die oben beschriebenen Grenzfälle.
- Führe anschließend `npm test` einschließlich Lint und Browser-Tests aus. Melde Exit-Code, Testzahlen, ausgelassene Prüfungen und technische Blocker getrennt. Unterscheide Nachbildung und echten Roll20-Test.
- Keine neuen Funktionen, keine Neugestaltung und keine fachfremden Umbauten. F5 bleibt teilweise offen. V3, T2 und der Praxistest T7 sind nicht beauftragt.

## Dokumentation und Übergabe

1. Übernimm diese Datei als `GEGENPRUEFUNG_CHATGPT_4.md`. Halte deine Bewertung separat in `REVIEW_CLAUDE_4.md` fest. Nenne je Befund Ursache, betroffene Funktionen, Änderung, Test vorher/nachher und verbleibende Grenzen.
2. Aktualisiere `HANDOVER.md`, `CHANGELOG.md`, `ARCHITECTURE.md`, `TASKS.md` und bei Bedarf `ROLL20_API.md`. Halte Versionsangaben und Kompatibilität konsistent.
3. Committe und pushe die geprüften Änderungen ausschließlich auf den genannten Entwicklungszweig. Gib Commit-ID, Vergleichslink und geänderte Dateien an. Kein Force-Push.
4. Liefere eine Test-ZIP mit beiden Skripten aus dem gemeldeten Commit und eine kurze Übergabe an ChatGPT zur unabhängigen Gegenprüfung. Benenne offene Punkte und die empfohlenen Schritte für T7.

Die Freigabe bleibt beim Projektleiter nach erneuter Gegenprüfung und Praxistest.
