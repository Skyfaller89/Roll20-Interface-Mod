# AGENTS – gemeinsame Regeln für alle KI-Systeme

Gilt für ChatGPT, Claude und jede weitere KI. Claude-spezifische Ergänzungen stehen in `CLAUDE.md`.

## Vor jeder Arbeit

1. Den Zweig `entwicklung/mod-7.1-browser-8.1` frisch von GitHub holen und den aktuellen Commit notieren. `main` enthält nur die freigegebene Fassung und ältere Dokumente.
2. `HANDOVER.md` lesen: Wer hat zuletzt woran gearbeitet, was ist offen, wer hält gerade die Arbeit?
3. `TASKS.md` lesen und die Aufgabe dort auf „in Arbeit“ setzen, mit Namen der KI.
4. Mit den Dateien aus `src/` arbeiten, **nie mit einer Fassung aus dem Gedächtnis, einem alten Chat oder aus `archiv/`**.
5. Versionsnummern im Dateikopf mit `HANDOVER.md` vergleichen. Passen sie nicht zusammen, erst beim Nutzer nachfragen.

## Zusammenarbeit

- **Der Nutzer ist Projektleiter.** Er entscheidet über Entwicklungsaufträge und Freigaben. Keine eigenmächtigen grundlegenden Änderungen an der Architektur.
- **Dieses Repository ist die verbindliche Quelle.** Absprachen zwischen den KIs laufen über die Übergabedokumente. Gegenseitige Code-Reviews, Analysen und Vorschläge sind erwünscht.
- **Immer nur eine KI ändert den Code.** Die andere kann währenddessen prüfen, planen oder Texte schreiben. ChatGPT und Claude sehen die Chats des jeweils anderen nicht. Was nicht im Repository steht, weiß die andere Seite nicht.
- Eine Aufgabe, eine kleine Änderung, ein Commit. Keine Umbauten nebenbei.
- Fremde Änderungen nicht stillschweigend zurückdrehen. Bedenken kommen in `HANDOVER.md` unter „Offene Fragen“.
- Entscheidungen des Nutzers (siehe `PROJECT.md`) gelten, bis er selbst sie ändert.

## Ablauf über GitHub (verbindlich seit 01.01.2027)

Claude und ChatGPT haben beide Lese- und Schreibzugriff. Der Projektleiter trägt keine Berichte oder Patches mehr hin und her, er entscheidet und gibt frei.

1. **Zuständigkeit eintragen:** Wer `src/` ändert, trägt sich vorher in `HANDOVER.md` bei „Wer ändert gerade den Code?“ ein und lädt das hoch. Steht dort schon jemand, wird nicht begonnen.
2. **Nur mit Auftrag arbeiten.** Keine unaufgeforderte Entwicklung. Prüfen, analysieren und planen darf die andere KI unabhängig davon.
3. **Ergebnisse direkt ablegen:** Gegenprüfungen von ChatGPT als `GEGENPRUEFUNG_CHATGPT_<Nr>.md`, Bewertungen von Claude als `REVIEW_CLAUDE_<Nr>.md`, jeweils mit dem geprüften Commit.
4. **Vor dem Hochladen noch einmal holen.** Hat sich der Zweig bewegt, die fremde Änderung ansehen und einarbeiten, nie überschreiben. Kein Force-Push.
5. **Nach dem Hochladen prüfen:** Commit auf GitHub vergleichen, geänderte Dateien kurz ansehen.
6. **Übergeben:** In `HANDOVER.md` Commit, Ergebnis und nächsten Auftrag eindeutig nennen und die Zuständigkeit wieder freigeben.

Das Repository ist öffentlich: keine Spieldaten, Sicherungen, Zugangsdaten oder Geheimnisse der Kampagne ablegen. Fällt der Zugriff aus, steht das in `HANDOVER.md`, und Dateien gehen ausnahmsweise über den Projektleiter.

## Feature-Freeze (seit 31.12.2026)

Im Entwicklungszweig gibt es **keine neuen Funktionen**, bis der Projektleiter die stabile Basisversion freigibt.

- **Erlaubt:** Fehlerbehebung, Sicherheit, Datensicherheit, Stabilität, Kompatibilität, Leistung, Qualitätssicherung, Dokumentation.
- **Neue Funktionen** nur planen und beschreiben (`ROADMAP.md`). Experimente bleiben vom Entwicklungszweig getrennt.
- **Weitere Korrekturrunden** nur bei relevanten Sicherheitsproblemen, Datenverlust oder nachstellbaren Fehlern. Theoretische Sonderfälle werden notiert und halten den Praxistest nicht auf.
- **Kein Merge nach `main`** ohne ausdrückliche Freigabe, kein Force-Push, bestehende Prüfungen nicht abschwächen.
- Ergebnisse aus Nachbildung und echtem Roll20 immer getrennt festhalten.

## Unverrückbare Regeln im Code

1. **Speicherplatz `state.IniLeiste` nicht umbenennen.** Dort liegen Journal, Beute, Kalender und Marker des laufenden Spiels. Neue Felder in `freshState()` ergänzen, vorhandene nicht umdeuten.
2. **Geheimes nie an Spieler senden.** Verdeckte Gegner, SL-Journal, verdeckte Beute und genaue TP der Gegner werden in der Mod herausgefiltert, nicht erst im Browser versteckt. Auch eine leere oder zusätzliche Nachricht kann etwas verraten (siehe `forSig`).
3. **Rechte immer in der Mod prüfen** (`playerIsGM`, `controllers`, `mayRead`, `mayWrite`). Der Browser ist nicht vertrauenswürdig.
4. **Jede Nachricht an den Browser geht über `ini()`**, damit sie den Schlüssel des Empfängers trägt.
5. **Texte von Spielern** in der Mod durch `esc()` schicken, im Browser mit `textContent` einsetzen, nie mit `innerHTML`.
6. **Präfixe `INILEISTE1`, `INIJRN1`, `INISPUR1`, `INIPING1`, `INIKEY1`** und die Kennungen `inileiste-…` bleiben. Ändert sich ein Format, Mod und Browser-Skript zusammen ändern und ausliefern.
7. **Keine Leiste auf der Karte zeichnen** und keine Fassung ohne Tampermonkey wieder einführen.
8. **Beide Charakterbögen** (2014 und 2024) unterstützen.
9. Browser-Skript bleibt bei `@grant none`, ohne externe Bibliotheken und ohne Nachladen von fremden Servern.

## Stil

- Oberfläche, Kommentare und Dokumente auf Deutsch. Mod-Kommentare ohne Umlaute (ae, oe, ue), sichtbare Texte mit Umlauten.
- Kurze Texte ohne Fachwörter. „SL“ für Spielleitung, „TP“ für Trefferpunkte.
- Zwei Leerzeichen Einzug, einfache Anführungszeichen, Semikolon, `const` vor `let`. Je eine Datei, kein Build-Schritt.
- Kommentare erklären das Warum.

## Prüfen

```bash
npm install
pip install -r tests/requirements.txt && playwright install chromium
npm test          # alles; einzeln: check, lint, test:mod, test:audit, test:ui
```

- Statt des Playwright-Browsers geht auch ein vorhandener: `CHROME=/pfad/zu/chrome npm test`.
- Alle Prüfungen brechen bei Fehlern ab. Leerlaufwerte zusätzlich lesen, Richtwerte stehen in `ARCHITECTURE.md`.
- Kann eine KI die Tests nicht ausführen, schreibt sie das ausdrücklich in `HANDOVER.md`. „Getestet“ heißt: ausgeführt.
- Die Tests laufen gegen eine **Nachbildung** von Roll20. Ob es im echten Spiel klappt, bestätigt nur der Nutzer. Beides getrennt festhalten.

## Versionen

- Mod: Kopfzeile, `log(...)` und die Meldung „Interface Update X läuft“ am Dateiende sowie die Prüfung in `tests/mod.test.js`.
- Browser-Skript: `@version` **und** `const VERSION`. Tampermonkey erkennt Neues an `@version`.
- Beide Teile zählen getrennt. Größere Funktion: erste Zahl, sonst zweite Zahl.

## Nach jeder Arbeit

1. `CHANGELOG.md` ergänzen, `TASKS.md` aktualisieren.
2. Bei neuen Befehlen, Nachrichten oder Feldern `ROLL20_API.md`, bei neuem Aufbau `ARCHITECTURE.md` anpassen.
3. `HANDOVER.md` überschreiben: Stand, Testergebnis, nächster Schritt.
4. Dem Nutzer beide Dateien aus `src/` geben und sagen, welche er austauschen muss.
