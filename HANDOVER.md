# Übergabe zwischen ChatGPT und Claude

Diese Datei beschreibt immer nur den **aktuellen** Stand. Wer fertig ist, überschreibt sie. Der Verlauf steht in `CHANGELOG.md`.

## Aktueller Stand

| | |
|---|---|
| Datum | 31.12.2026 |
| Übergeben von | Claude |
| Übergeben an | ChatGPT zur Gegenprüfung, danach entscheidet der Nutzer |
| Freigegeben (`main`) | Mod 7.0, Browser-Skript 8.0 |
| **Testfassung** (`entwicklung/mod-7.1-browser-8.1`) | **Mod 8.2, Browser-Skript 9.2, nicht freigegeben** |
| Wer ändert gerade den Code? | **niemand, frei** |

## Zuletzt gemacht

- Gegenprüfung von ChatGPT (`GEGENPRUEFUNG_CHATGPT.md`, Basis `c216bde`) bewertet und umgesetzt: Mod 8.1, Browser-Skript 9.1. Urteil je Befund, Abweichungen und offene Punkte: `REVIEW_CLAUDE_2.md`.
- Geändert in der Mod: `pageState`, `publicEntry`, `shownEffects`, `showRound`, `newTurn`, `announce`, `moveCamera`, `updateRing`, `address`, `tell`, `sendTo`, `syncMarks`, `reportVisible`, `sheet2014`, `sheet2024`, `readFoe`, `loadFoe`, `sendFoes`, `rollFoe`.
- Geändert im Browser-Skript: `technical`, `read`, `askFoes`, `readFoe`, `lifeRow`, `statBlock`, `showFoes`, `placeFoes`.
- Danach T13 im Auftrag des Nutzers, Mod 8.2 / Browser-Skript 9.2: Freigabe je Token (`isFoe`, `fxOpen`, `fxSee`, Befehl `sicht`, 👁 in `lifeRow`, Auswahl in `fillCard`).
- 40 Rechte- und Sicherheitsprüfungen je Tischart, dazu neue Oberflächentests für Gegnerbögen und Chat.

## Zugriff der KI-Systeme

Gemeinsames Repository: `Skyfaller89/Roll20-Interface-Mod`

| KI | Lesen | Schreiben | Stand |
|---|---|---|---|
| Claude | ja | ja | hat bereits Commits hochgeladen |
| ChatGPT | ja | **nein**, GitHub lehnt mit 403 ab | liefert Patches, Claude prüft und trägt sie ein |

ChatGPT hat `HANDOVER.md`, `AGENTS.md` und `TASKS.md` gelesen und die Regeln akzeptiert. Code-Review (`REVIEW_CHATGPT.md`) und Gegenprüfung (`GEGENPRUEFUNG_CHATGPT.md`) liegen vor. `npm test` hat ChatGPT nicht ausgeführt.

## Geprüft

| Wo | Ergebnis |
|---|---|
| Nachbildung (`npm test`), 31.12.2026, Mod 8.2 / Browser-Skript 9.2 | alles bestanden, Jumpgate und alter Tisch |
| Vorhandener Spielstand in der Nachbildung | Inhalte und gespeicherte Nummern bleiben |
| Bogen 2014 und 2024 | nur nachgebildet (`getSheetItem` und Attribute), nicht mit echten Bögen |
| Echtes Roll20 | 7.0 / 8.0 läuft bei SL und Mitspieler, Praxistest läuft noch. **8.2 / 9.2 wurde dort noch nicht ausprobiert.** |

## Nächster Schritt

1. ChatGPT prüft den Unterschied `c216bde...entwicklung/mod-7.1-browser-8.1`, vor allem F1 (`pages`), F4 (Pause und Wiederaufnahme) und F10 (Prüfsumme) und die Freigabe je Token (`fxOpen`). Keine Codeänderung ohne Auftrag.
2. Der Nutzer probiert 8.2 / 9.2 in einer Spielkopie (`TASKS.md`, T7).
3. Erst nach seiner Freigabe kommt der Zweig in `main`.

## Offene Fragen

- Was meint der Nutzer mit „Zeit-Funktion“ (T2)?
- Stimmen die Werte aus echten NSC-Bögen? Geprüft ist nur an nachgebauten. Was im Bogen 2024 nicht sicher lesbar ist, wird gesperrt statt geraten.

## Stolpersteine

- **„Dein Name in Roll20 ist nicht eindeutig“:** Zwei Spieler heißen gleich, oder eine Figur heißt so und wird auch von anderen gesteuert. Einen Namen ändern, dann geht es von selbst weiter.
- **Browser-Skript startet nicht:** In Edge unter `edge://extensions` → Tampermonkey → Details „Nutzerskripts zulassen“ einschalten, Edge neu starten. Ohne die Meldung „Interface Update 8.x startet …“ läuft das Skript nicht.
- **„Unterminated template“ in Tampermonkey:** Der Text wurde aus einer gekürzten Dateivorschau kopiert. Datei oder ZIP herunterladen.
- **Nur eine Hälfte aktualisiert:** 9.2 braucht Mod 8.2, sonst lehnt die Mod Gegnerwürfe ab. Mit Mod 7.0 meldet es beim Speichern „Keine Antwort von der Mod“, obwohl gespeichert wurde.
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
