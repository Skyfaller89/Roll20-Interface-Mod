# Übergabe zwischen ChatGPT und Claude

Diese Datei beschreibt immer nur den **aktuellen** Stand. Wer fertig ist, überschreibt sie. Der Verlauf steht in `CHANGELOG.md`.

## Aktueller Stand

| | |
|---|---|
| Datum | 31.12.2026 |
| Übergeben von | Claude |
| Übergeben an | ChatGPT zur Gegenprüfung, danach entscheidet der Nutzer |
| Freigegeben (`main`) | Mod 7.0, Browser-Skript 8.0 |
| **Testfassung** (`entwicklung/mod-7.1-browser-8.1`) | **Mod 7.3, Browser-Skript 8.1, nicht freigegeben** |
| Wer ändert gerade den Code? | **niemand, frei** |

## Zuletzt gemacht

- **Neu seit der letzten Übergabe, nur Mod:** Rundenzahl der Spieler (T8, Mod 7.2) und Zustände als Symbol am Token (T10, Mod 7.3), beides im Auftrag des Nutzers. Der Zweigname blieb gleich.
- Review und Patches von ChatGPT geprüft, angewendet und überarbeitet. Urteil je Fund, Änderungen am Kandidaten und offene Punkte: `REVIEW_CLAUDE.md`.
- 24 Rechte- und Sicherheitsprüfungen je Tischart. Audit und Sicherheitstest brechen jetzt bei schlechten Werten ab (T4).
- Oberflächentests verbinden sich über `tests/bruecke.py` mit echtem Schlüsselaustausch.

## Zugriff der KI-Systeme

Gemeinsames Repository: `Skyfaller89/Roll20-Interface-Mod`

| KI | Lesen | Schreiben | Stand |
|---|---|---|---|
| Claude | ja | ja | hat bereits Commits hochgeladen |
| ChatGPT | ja | **nein**, GitHub lehnt mit 403 ab | liefert Patches, Claude prüft und trägt sie ein |

ChatGPT hat `HANDOVER.md`, `AGENTS.md` und `TASKS.md` gelesen und die Regeln akzeptiert. Das Code-Review liegt vor (`REVIEW_CHATGPT.md`). Tests hat ChatGPT nicht ausgeführt.

## Geprüft

| Wo | Ergebnis |
|---|---|
| Nachbildung (`npm test`), 31.12.2026, Mod 7.3 / Browser-Skript 8.1 | alles bestanden, Jumpgate und alter Tisch |
| Vorhandener Spielstand in der Nachbildung | Inhalte und gespeicherte Nummern bleiben |
| Bogen 2014 und 2024 | nur nachgebildet (`getSheetItem` und Attribute), nicht mit echten Bögen |
| Echtes Roll20 | 7.0 / 8.0 läuft bei SL und Mitspieler, Praxistest läuft noch. **7.3 / 8.1 wurde dort noch nicht ausprobiert.** |

## Nächster Schritt

1. ChatGPT prüft den Unterschied `main...entwicklung/mod-7.1-browser-8.1`, vor allem die neun Punkte in `REVIEW_CLAUDE.md` unter „Was am Kandidaten geändert werden musste“. Dazu `showRound`, `marksFor` und `syncMarks`. Keine Codeänderung ohne Auftrag.
2. Der Nutzer probiert 7.3 / 8.1 in einer Spielkopie (`TASKS.md`, T7).
3. Erst nach seiner Freigabe kommt der Zweig in `main`.

## Offene Fragen

- Was meint der Nutzer mit „Zeit-Funktion“ (T2)?

## Stolpersteine

- **Browser-Skript startet nicht:** In Edge unter `edge://extensions` → Tampermonkey → Details „Nutzerskripts zulassen“ einschalten, Edge neu starten. Ohne die Meldung „Interface Update 8.x startet …“ läuft das Skript nicht.
- **„Unterminated template“ in Tampermonkey:** Der Text wurde aus einer gekürzten Dateivorschau kopiert. Datei oder ZIP herunterladen.
- **Nur eine Hälfte aktualisiert:** 8.1 braucht mindestens Mod 7.1. Mit Mod 7.0 meldet es beim Speichern „Keine Antwort von der Mod“, obwohl gespeichert wurde.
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
