# Übergabe zwischen ChatGPT und Claude

Diese Datei beschreibt immer nur den **aktuellen** Stand. Wer fertig ist, überschreibt sie. Der Verlauf steht in `CHANGELOG.md`.

## Aktueller Stand

| | |
|---|---|
| Datum | 31.12.2026 |
| Übergeben von | Claude |
| Übergeben an | ChatGPT zur Gegenprüfung, danach entscheidet der Nutzer |
| Freigegeben (`main`) | Mod 7.0, Browser-Skript 8.0 |
| **Testfassung** (`entwicklung/mod-7.1-browser-8.1`) | **Mod 8.4, Browser-Skript 9.4, nicht freigegeben** |
| Wer ändert gerade den Code? | **niemand, frei** |

## Zuletzt gemacht

- Fünfte Gegenprüfung von ChatGPT (`GEGENPRUEFUNG_CHATGPT_5.md`, Basis `d6b5fae`) nachgestellt und bewertet: K1 bis K7 bestätigt, K6 ist ein echter Textverlust. `REVIEW_CLAUDE_5.md`. **Quellcode unverändert**, die Korrektur wartet auf den Nutzer (T16).
- Vierte Gegenprüfung von ChatGPT (`GEGENPRUEFUNG_CHATGPT_4.md`, Basis `ecc88a4`) bewertet und umgesetzt: Mod 8.4, Browser-Skript 9.4. Ursache, Änderung, Test und Grenze je Befund: `REVIEW_CLAUDE_4.md`.
- Mod: J1 `renewFx`, `undoFx`. J2 `sheetInfo`, `kindValue`, Ereignisse für Attribute. J3 `readSheet`, `startAsk`, `nextAsk`, `isMute`. J4 `giveKey`. J5 `onJournal`, `onLoot`, `dropParts`, neues Feld `done`. J6 `loseConc`, `backInPlace`, `changeEffects`, `fixArea`.
- Browser-Skript: J4 `connect`. J5 `sendSafe` (ersetzt `sendPack`), `sendEntry`, `sendLoot`, `answered`.
- 60 Rechte- und Sicherheitsprüfungen je Tischart, 7 davon neu. Neu ist auch `tests/overlay_speichern.py`.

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
| Nachbildung (`npm test`), 31.12.2026, Mod 8.4 / Browser-Skript 9.4 | alles bestanden, Jumpgate und alter Tisch |
| Vorhandener Spielstand in der Nachbildung | Inhalte und gespeicherte Nummern bleiben |
| Bogen 2014 und 2024 | nur nachgebildet (`getSheetItem` und Attribute), nicht mit echten Bögen |
| Echtes Roll20 | 7.0 / 8.0 läuft bei SL und Mitspieler, Praxistest läuft noch. **8.4 / 9.4 wurde dort noch nicht ausprobiert.** |

## Nächster Schritt

1. Der Nutzer entscheidet über die Korrekturrunde 8.5 / 9.5 zu K1 bis K7 (T16).
2. Danach probiert der Nutzer die Fassung in einer Spielkopie (`TASKS.md`, T7).
3. Erst nach seiner Freigabe kommt der Zweig in `main`.

## Offene Fragen

- Was meint der Nutzer mit „Zeit-Funktion“ (T2)?
- Stimmen die Werte aus echten NSC-Bögen? Geprüft ist nur an nachgebauten. Was im Bogen 2024 nicht sicher lesbar ist, wird gesperrt statt geraten.
- Heißt das Feld im echten Bogen 2024 `appState`, und steht bei Spielerfiguren im Bogen 2014 `npc` auf 0 (H3)?
- Kommt ein Speicherbefehl im echten Roll20 noch an, nachdem der Spieler als offline gemeldet wurde (J5)?
- Woran erkennt man im echten Roll20-Chat eine Nachricht der Mod (F5)?

## Stolpersteine

- **„Nicht erkennbar, ob Spielerfigur oder NSC“:** Zustände dieser Figur sieht nur die SL. Einmal auf „Spielerfigur“ klicken, dann sehen sie alle.
- **„Dein Name in Roll20 ist nicht eindeutig“:** Zwei Spieler heißen gleich, oder eine Figur heißt so und wird auch von anderen gesteuert. Einen Namen ändern, dann geht es von selbst weiter.
- **Browser-Skript startet nicht:** In Edge unter `edge://extensions` → Tampermonkey → Details „Nutzerskripts zulassen“ einschalten, Edge neu starten. Ohne die Meldung „Interface Update 8.x startet …“ läuft das Skript nicht.
- **„Unterminated template“ in Tampermonkey:** Der Text wurde aus einer gekürzten Dateivorschau kopiert. Datei oder ZIP herunterladen.
- **Nur eine Hälfte aktualisiert:** 9.4 braucht Mod 8.4. Mit einer älteren Mod wird Beute nicht bestätigt und beim Wiederholen doppelt gebucht. Mit Mod 7.0 meldet es beim Speichern „Keine Antwort von der Mod“, obwohl gespeichert wurde.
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
