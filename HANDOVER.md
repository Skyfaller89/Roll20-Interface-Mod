# Übergabe zwischen ChatGPT und Claude

Diese Datei beschreibt immer nur den **aktuellen** Stand. Wer fertig ist, überschreibt sie. Der Verlauf steht in `CHANGELOG.md`.

## Aktueller Stand

| | |
|---|---|
| Datum | 31.12.2026 |
| Übergeben von | Claude |
| Übergeben an | offen, der Nutzer entscheidet |
| Mod | 7.0, `src/InterfaceUpdate.js` |
| Browser-Skript | 8.0, `src/InterfaceUpdate-Overlay.user.js` |
| Wer ändert gerade den Code? | **niemand, frei** |

## Zuletzt gemacht

- Leiste auf der Karte entfernt, das Projekt läuft nur noch als Kombination.
- Porträts und Startmeldung verbessert.
- Tests in dieses Repository übernommen und Dokumente angelegt.
- ChatGPT angebunden (T3) und Dokumente dazu aktualisiert. Der Quellcode ist unverändert.
- Alle Marker-Serien, Vorschaubilder und alten Fassungen hochgeladen (`medien/`, `archiv/`), alle Icons zusätzlich als einzelne SVG und PNG.

## Zugriff der KI-Systeme

Gemeinsames Repository: `Skyfaller89/Roll20-Interface-Mod`

| KI | Lesen | Schreiben | Stand |
|---|---|---|---|
| Claude | ja | ja | hat bereits Commits hochgeladen |
| ChatGPT | ja | ja, laut eigener Prüfung der Berechtigungen | noch kein Commit |

ChatGPT hat `HANDOVER.md`, `AGENTS.md` und `TASKS.md` gelesen und die Regeln akzeptiert. Den Quellcode hat ChatGPT noch nicht im Einzelnen analysiert und die Tests noch nicht selbst ausgeführt.

## Geprüft

| Wo | Ergebnis |
|---|---|
| Nachbildung (`npm test`), 31.12.2026 | alles bestanden, Jumpgate und alter Tisch |
| Update von 6.3 auf 7.0 in der Nachbildung | alte Leiste verschwindet, nur der Marker bleibt |
| Echtes Roll20 | Mitspieler meldet nach Installation von 8.0: läuft. **Alle weiteren Funktionen werden gerade getestet**, Ergebnisse stehen aus. |

## Nächster Schritt

Beide KIs warten auf einen neuen Entwicklungsauftrag des Nutzers. Offen sind:

1. Rückmeldungen aus dem Praxistest (`TASKS.md`, T1), danach Fehler beheben.
2. Zeit-Funktion mit dem Nutzer klären (T2).

## Offene Fragen

- Was meint der Nutzer mit „Zeit-Funktion“?

## Stolpersteine

- **Browser-Skript startet nicht:** In Edge unter `edge://extensions` → Tampermonkey → Details „Nutzerskripts zulassen“ einschalten, Edge neu starten. Ohne die Meldung „Interface Update 8.0 startet …“ läuft das Skript nicht.
- **„Unterminated template“ in Tampermonkey:** Der Text wurde aus einer gekürzten Dateivorschau kopiert. Datei oder ZIP herunterladen.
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
