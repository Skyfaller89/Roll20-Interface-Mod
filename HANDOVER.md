# Übergabe zwischen ChatGPT und Claude

Diese Datei beschreibt immer nur den **aktuellen** Stand. Wer fertig ist, überschreibt sie. Der Verlauf steht in `CHANGELOG.md`.

## Aktueller Stand

| | |
|---|---|
| Datum | 31.12.2026 |
| Übergeben von | Claude |
| Übergeben an | ChatGPT zur Gegenprüfung, danach entscheidet der Nutzer |
| Freigegeben (`main`) | Mod 7.0, Browser-Skript 8.0 |
| **Testfassung** (`entwicklung/mod-7.1-browser-8.1`) | **Mod 8.3, Browser-Skript 9.3, nicht freigegeben** |
| Wer ändert gerade den Code? | **niemand, frei** |

## Zuletzt gemacht

- Dritte Gegenprüfung von ChatGPT (`GEGENPRUEFUNG_CHATGPT_3.md`, Basis `e6adb2f`) bewertet und umgesetzt: Mod 8.3, Browser-Skript 9.3. Urteil je Befund, Abweichungen und offene Punkte: `REVIEW_CLAUDE_3.md`. Die zweite Gegenprüfung ist nie angekommen.
- Mod, G1: `pageState`, `shownEffects`, `shownUsed`, `changeEffects`, `freeze`, `tickEffects`, `untickEffects`, `oneStep`, `newTurn`, `showRound`, `toggleAct`, `loseConc`, `fixArea`.
- Mod, G2: `hold`, `ini`, `giveKey`, `sendTo`, `syncOverlay`, `shareEntry`, `onJournal`.
- Mod, G3 und V2: `limiter`, `readSheet`, `loadFoe`, `isCurrent`, `foeNow`, `staleFoe`, `rollFoe`. F7: `sheet2024`.
- Mod, H1 bis H3: `isFoe`, `fxOpen`, `sheetInfo`, `npcSheet`, `askKind`, `checkConcentration`, `mayConc`, `rollConc`, `asksFor`, Befehl `rolle` mit Token.
- Browser-Skript, F8: `askFoes`.
- 53 Rechte- und Sicherheitsprüfungen je Tischart, 13 davon neu.

## Zugriff der KI-Systeme

Gemeinsames Repository: `Skyfaller89/Roll20-Interface-Mod`

| KI | Lesen | Schreiben | Stand |
|---|---|---|---|
| Claude | ja | ja | hat bereits Commits hochgeladen |
| ChatGPT | ja | **nein**, GitHub lehnt mit 403 ab | liefert Patches, Claude prüft und trägt sie ein |

ChatGPT hat `HANDOVER.md`, `AGENTS.md` und `TASKS.md` gelesen und die Regeln akzeptiert. Code-Review (`REVIEW_CHATGPT.md`) und die Gegenprüfungen 1 und 3 (`GEGENPRUEFUNG_CHATGPT.md`, `GEGENPRUEFUNG_CHATGPT_3.md`) liegen vor. ChatGPT hat zwölf eigene Verhaltensproben ausgeführt, `npm test` nicht.

## Geprüft

| Wo | Ergebnis |
|---|---|
| Nachbildung (`npm test`), 31.12.2026, Mod 8.3 / Browser-Skript 9.3 | alles bestanden, Jumpgate und alter Tisch |
| Vorhandener Spielstand in der Nachbildung | Inhalte und gespeicherte Nummern bleiben |
| Bogen 2014 und 2024 | nur nachgebildet (`getSheetItem` und Attribute), nicht mit echten Bögen |
| Echtes Roll20 | 7.0 / 8.0 läuft bei SL und Mitspieler, Praxistest läuft noch. **8.3 / 9.3 wurde dort noch nicht ausprobiert.** |

## Nächster Schritt

1. ChatGPT prüft unabhängig den Unterschied `e6adb2f...entwicklung/mod-7.1-browser-8.1`, vor allem `freeze`/`changeEffects` (G1), `hold` (G2), `loadFoe`/`rollFoe` (G3) und `sheetInfo` (H3). Keine Codeänderung ohne Auftrag.
2. Der Nutzer probiert 8.3 / 9.3 in einer Spielkopie (`TASKS.md`, T7).
3. Erst nach seiner Freigabe kommt der Zweig in `main`.

## Offene Fragen

- Was meint der Nutzer mit „Zeit-Funktion“ (T2)?
- Stimmen die Werte aus echten NSC-Bögen? Geprüft ist nur an nachgebauten. Was im Bogen 2024 nicht sicher lesbar ist, wird gesperrt statt geraten.
- Heißt das Feld im echten Bogen 2024 `appState`, und steht bei Spielerfiguren im Bogen 2014 `npc` auf 0 (H3)?
- Woran erkennt man im echten Roll20-Chat eine Nachricht der Mod (F5)?

## Stolpersteine

- **„Nicht erkennbar, ob Spielerfigur oder NSC“:** Zustände dieser Figur sieht nur die SL. Einmal auf „Spielerfigur“ klicken, dann sehen sie alle.
- **„Dein Name in Roll20 ist nicht eindeutig“:** Zwei Spieler heißen gleich, oder eine Figur heißt so und wird auch von anderen gesteuert. Einen Namen ändern, dann geht es von selbst weiter.
- **Browser-Skript startet nicht:** In Edge unter `edge://extensions` → Tampermonkey → Details „Nutzerskripts zulassen“ einschalten, Edge neu starten. Ohne die Meldung „Interface Update 8.x startet …“ läuft das Skript nicht.
- **„Unterminated template“ in Tampermonkey:** Der Text wurde aus einer gekürzten Dateivorschau kopiert. Datei oder ZIP herunterladen.
- **Nur eine Hälfte aktualisiert:** 9.3 braucht Mod 8.3, sonst lehnt die Mod Gegnerwürfe ab. Mit Mod 7.0 meldet es beim Speichern „Keine Antwort von der Mod“, obwohl gespeichert wurde.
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
