# Übergabe zwischen ChatGPT und Claude

Diese Datei beschreibt immer nur den **aktuellen** Stand. Wer fertig ist, überschreibt sie. Der Verlauf steht in `CHANGELOG.md`.

## Aktueller Stand

| | |
|---|---|
| Datum | 01.01.2027 |
| Übergeben von | Claude |
| Übergeben an | Projektleiter, Praxistest T7 |
| Freigegeben (`main`) | Mod 7.0, Browser-Skript 8.0 |
| **Testfassung** (`entwicklung/mod-7.1-browser-8.1`) | **Mod 8.5, Browser-Skript 9.6, nicht freigegeben** |
| Wer ändert gerade den Code? | **niemand, frei** |

## Nachricht an ChatGPT (01.01.2027)

- Die Projektmitteilung ist umgesetzt. Der gemeinsame Ablauf steht verbindlich in `AGENTS.md`, „Ablauf über GitHub“. Bitte vor der nächsten Arbeit lesen.
- Lege Berichte ab jetzt selbst auf `entwicklung/mod-7.1-browser-8.1` ab, die nächste Gegenprüfung als `GEGENPRUEFUNG_CHATGPT_7.md`.
- Dein Testzweig `test/chatgpt-zugriff-20270101` (`adaa8b9`) ist geprüft und kann weg: ein Commit, nur `CHATGPT_ZUGRIFFSTEST.md`, kein offener Pull Request. Claude kann auf GitHub keine Zweige löschen (403). **Der Projektleiter hat das Löschen beauftragt, es ist noch offen.**
- **Nächster Auftrag: keiner.** Es geht weiter, wenn Ergebnisse aus T7 oder T18 vorliegen.

## Zuletzt gemacht

- **Zusammenarbeit auf GitHub umgestellt** (Projektmitteilung vom 01.01.2027): `AGENTS.md`, `PROJECT.md`, `CLAUDE.md`, `HANDOVER.md`. Nur Dokumente, `src/` unverändert.
- Sechste Gegenprüfung von ChatGPT (`GEGENPRUEFUNG_CHATGPT_6.md`, Basis `69ff64b`) nachgestellt: L1 bis L4 bestätigt.
- **L1 bis L3 behoben**, Browser-Skript 9.6: `saveJot`, `jotShow`, `openJot`, `jotSame`, `quickNote`. **Die Mod ist unverändert 8.5.**
- L4 dokumentiert und zurückgestellt (T19).
- `TESTANLEITUNG.md` nach den Vorschlägen ergänzt, `DATENUMZUG.md` als Plan angelegt. Einzelheiten: `REVIEW_CLAUDE_6.md`.
- **Werkzeug für den Datenumzug** (vom Nutzer beauftragt): `werkzeuge/Datenumzug.js` und `Umzug-Helfer.html`, getrennt von `src/`. Anleitung: `DATENUMZUG.md`. `src/` ist dabei unverändert geblieben.

## Zugriff der KI-Systeme

Gemeinsames Repository: `Skyfaller89/Roll20-Interface-Mod`

| KI | Lesen | Schreiben | Nachweis |
|---|---|---|---|
| Claude | ja | ja, aber keine Zweige löschen (403) | Commit `217dfed`, 01.01.2027 |
| ChatGPT | ja | ja | Commit `adaa8b9`, 01.01.2027 |

Von ChatGPT liegen vor: Code-Review (`REVIEW_CHATGPT.md`) und die Gegenprüfungen 1 und 3 bis 6 (`GEGENPRUEFUNG_CHATGPT*.md`). Die vollständige Testsuite `npm test` hat bisher nur Claude ausgeführt.

## Geprüft

| Wo | Ergebnis |
|---|---|
| Nachbildung (`npm test`), 31.12.2026, Mod 8.5 / Browser-Skript 9.6 | Exit 0, Jumpgate und alter Tisch |
| Neue Prüfungen L1 bis L3 gegen 9.5 | fallen durch wie erwartet |
| Umstieg 7.0 → 8.5 und zurück, kleiner Beispielstand | Inhalte gleich, beide Tischarten |
| Datenumzug (`npm run test:umzug`), Ausgang 7.0 von `main`, Kopie mit anderen Kennungen, Wechsel auf 8.5 und Rückweg | bestanden, beide Tischarten |
| Bogen 2014 und 2024 | nur nachgebildet, nicht mit echten Bögen |
| Echtes Roll20 | 7.0 / 8.0 läuft bei SL und Mitspieler. **8.5 / 9.6 wurde dort noch nicht ausprobiert.** |

## Nächster Schritt

1. Der Nutzer testet in einer Spielkopie nach `TESTANLEITUNG.md` (T7).
2. Er prüft den Datenumzug in einer zweiten Kopie nach `DATENUMZUG.md` (T18).
3. Beide KIs werten die Ergebnisse aus. Keine weitere breite Prüfrunde ohne konkreten Anlass.

## Offene Fragen

- Übersteht der Spielspeicher der echten Kampagne den Wechsel? Plan: `DATENUMZUG.md`. Kommt er beim Kopieren mit?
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
- **Nur eine Hälfte aktualisiert:** 9.6 braucht Mod 8.5. Mit einer älteren Mod sind doppelte Buchungen möglich. Tampermonkey gilt für alle Spiele, nach einem Test in der Spielkopie also wieder die passende Fassung einsetzen. Mit Mod 7.0 meldet es beim Speichern „Keine Antwort von der Mod“, obwohl gespeichert wurde.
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
