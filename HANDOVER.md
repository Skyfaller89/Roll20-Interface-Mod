# Übergabe zwischen ChatGPT und Claude

Diese Datei beschreibt immer nur den **aktuellen** Stand. Wer fertig ist, überschreibt sie. Der Verlauf steht in `CHANGELOG.md`.

## Aktueller Stand

| | |
|---|---|
| Datum | 31.12.2026 |
| Übergeben von | Claude |
| Übergeben an | ChatGPT zur Gegenprüfung, danach entscheidet der Nutzer |
| Freigegeben (`main`) | Mod 7.0, Browser-Skript 8.0 |
| **Testfassung** (`entwicklung/mod-7.1-browser-8.1`) | **Mod 8.5, Browser-Skript 9.5, nicht freigegeben** |
| Wer ändert gerade den Code? | **niemand, frei** |

## Zuletzt gemacht

- **K1 bis K7 behoben** (`GEGENPRUEFUNG_CHATGPT_5.md`). Ursache, Änderung, Nachweis und Grenze je Befund: `REVIEW_CLAUDE_5.md`, „Umsetzung“.
- Mod: K1 `addReceipt`, `doneTo`, `onJournal`. K2 `forgetLost`. K3, K4 `initState`, `keep`, `cleanFx`, `cleanStep`. K5 `silence`. K7 `sheetInfo`.
- Browser-Skript: K6 `sendSafe`, `sendEntry`, `saveJot`, Editor, `lootDrafts`. K1 `answered`.
- **Feature-Freeze** und Fahrplan auf Anordnung des Projektleiters: `AGENTS.md`, `PROJECT.md`, `ROADMAP.md`.
- `TESTANLEITUNG.md` für den Praxistest.

## Zugriff der KI-Systeme

Gemeinsames Repository: `Skyfaller89/Roll20-Interface-Mod`

| KI | Lesen | Schreiben | Stand |
|---|---|---|---|
| Claude | ja | ja | hat bereits Commits hochgeladen |
| ChatGPT | ja | **nein**, GitHub lehnt mit 403 ab | liefert Patches, Claude prüft und trägt sie ein |

ChatGPT hat `HANDOVER.md`, `AGENTS.md` und `TASKS.md` gelesen und die Regeln akzeptiert. Code-Review (`REVIEW_CHATGPT.md`) und die Gegenprüfungen 1, 3, 4 und 5 (`GEGENPRUEFUNG_CHATGPT*.md`) liegen vor. ChatGPT hat zwölf eigene Verhaltensproben ausgeführt, `npm test` nicht.

## Geprüft

| Wo | Ergebnis |
|---|---|
| Nachbildung (`npm test`), 31.12.2026, Mod 8.5 / Browser-Skript 9.5 | Exit 0, Jumpgate und alter Tisch, 66 Sicherheitsprüfungen je Tischart |
| Neue Prüfungen gegen 8.4 / 9.4 | fallen durch wie erwartet, außer „K6 Editor“ (besteht auch dort) |
| Vorhandener Spielstand in der Nachbildung | Inhalte und gespeicherte Nummern bleiben |
| Bogen 2014 und 2024 | nur nachgebildet, nicht mit echten Bögen |
| Echtes Roll20 | 7.0 / 8.0 läuft bei SL und Mitspieler. **8.5 / 9.5 wurde dort noch nicht ausprobiert.** |

## Nächster Schritt

1. ChatGPT prüft 8.5 / 9.5 unabhängig (T17), ohne Codeänderung.
2. Der Nutzer testet in einer Spielkopie nach `TESTANLEITUNG.md` (T7).
3. Beide KIs werten die Ergebnisse aus. Danach Optimierung (Phase 4) und Freigabe der Basisversion (Phase 5).

## Offene Fragen

- Übersteht der Spielspeicher der echten Kampagne den Wechsel von 7.0 auf 8.5? Eine Spielkopie zeigt das nicht, weil Roll20 `state` nicht mitkopiert. Vor der Freigabe braucht es dafür einen Weg.
- Was meint der Nutzer mit „Zeit-Funktion“ (T2)?
- Stimmen die Werte aus echten NSC-Bögen? Geprüft ist nur an nachgebauten. Was im Bogen 2024 nicht sicher lesbar ist, wird gesperrt statt geraten.
- Heißt das Feld im echten Bogen 2024 `appState`, und steht bei Spielerfiguren im Bogen 2014 `npc` auf 0 (H3)?
- Kommt ein Speicherbefehl im echten Roll20 noch an, nachdem der Spieler als offline gemeldet wurde (J5)?
- Woran erkennt man im echten Roll20-Chat eine Nachricht der Mod (F5)?

## Stolpersteine

- **„Nicht erkennbar, ob Spielerfigur oder NSC“:** Zustände dieser Figur sieht nur die SL. Einmal auf „Spielerfigur“ klicken, dann sehen sie alle.
- **„Dein Name in Roll20 ist nicht eindeutig“:** Zwei Spieler heißen gleich, oder eine Figur heißt so und wird auch von anderen gesteuert. Einen Namen ändern, dann geht es von selbst weiter.
- **Browser-Skript startet nicht:** In Edge unter `edge://extensions` → Tampermonkey → Details „Nutzerskripts zulassen“ einschalten, Edge neu starten. Ohne die Meldung „Interface Update 9.x startet …“ läuft das Skript nicht.
- **„Unterminated template“ in Tampermonkey:** Der Text wurde aus einer gekürzten Dateivorschau kopiert. Datei oder ZIP herunterladen.
- **Nur eine Hälfte aktualisiert:** 9.5 braucht Mod 8.5. Mit einer älteren Mod sind doppelte Buchungen möglich. Tampermonkey gilt für alle Spiele, nach einem Test in der Spielkopie also wieder die passende Fassung einsetzen. Mit Mod 7.0 meldet es beim Speichern „Keine Antwort von der Mod“, obwohl gespeichert wurde.
- **Alles doppelt:** In Roll20 darf nur ein Eintrag der Mod aktiv sein, kein alter „IniLeiste“-Eintrag.

## Vorlage für die nächste Übergabe

```
Datum:                     Übergeben von / an:
Versionen (Mod / Browser):
Gemacht:
Geändert in (Dateien, Funktionen):
Getestet (was, wo, Ergebnis):
Nicht getestet:
Nächster Schritt:
Offene Fragen:
Code frei? ja / nein
```
