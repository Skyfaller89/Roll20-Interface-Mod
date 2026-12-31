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

## Geprüft

| Wo | Ergebnis |
|---|---|
| Nachbildung (`npm test`), 31.12.2026 | alles bestanden, Jumpgate und alter Tisch |
| Update von 6.3 auf 7.0 in der Nachbildung | alte Leiste verschwindet, nur der Marker bleibt |
| Echtes Roll20 | Mitspieler meldet nach Installation von 8.0: läuft. **Alle weiteren Funktionen werden gerade getestet**, Ergebnisse stehen aus. |

## Nächster Schritt

1. Rückmeldungen aus dem Praxistest abwarten (`TASKS.md`, T1) und Fehler beheben.
2. Zeit-Funktion mit dem Nutzer klären (T2).

## Offene Fragen

- Was meint der Nutzer mit „Zeit-Funktion“?
- Gemeinsames Repository: `Skyfaller89/Roll20-Interface-Mod`. Claude hat Schreibzugriff, bei ChatGPT ist es offen. Ohne Zugriff gibt der Nutzer den ganzen Ordner als ZIP weiter.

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
