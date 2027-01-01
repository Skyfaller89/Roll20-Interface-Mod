# CLAUDE – Anweisungen für Claude

@AGENTS.md

Die Regeln aus `AGENTS.md` gelten vollständig. Zusätzlich:

## Start einer Sitzung

- Zuerst `git fetch` und den Entwicklungszweig mit dem eigenen Stand vergleichen. ChatGPT lädt selbst hoch, die lokale Kopie kann veraltet sein.
- Dann `HANDOVER.md` und `TASKS.md` lesen, dann den betroffenen Abschnitt in `src/`. Beide Dateien sind mit `// ---------- Name ----------` gegliedert: `grep -n -- "// ------" src/*.js`.
- Die Dateien in `src/` sind groß. Gezielt lesen statt komplett laden.
- Hat ChatGPT am Code etwas geändert, die Änderung mit `git diff` ansehen und die Tests laufen lassen, bevor darauf aufgebaut wird.

## Arbeiten

- Kleine, gezielte Ersetzungen statt neu geschriebener Dateien.
- Arbeitskopien und Bildschirmfotos nicht ins Repository legen. `tests/out/` wird ignoriert.
- Der Chat des Nutzers läuft oft am Handy: kurz antworten, Ergebnis zuerst, keine Protokolle.
- Aussehen vor der Auslieferung mit einem Bildschirmfoto aus den Oberflächentests prüfen.

## Ausliefern

- Ergebnisse für ChatGPT stehen im Repository. Der Nutzer bekommt keinen Text zum Weiterreichen, nur das Ergebnis und was er entscheiden oder testen muss.
- Dem Nutzer die Dateien unter ihren festen Namen schicken: `InterfaceUpdate.js` (Roll20) und `InterfaceUpdate-Overlay.user.js` (Tampermonkey).
- Zum Weitergeben an Spieler das Browser-Skript zusätzlich als ZIP. Die Dateivorschau im Chat hat den Text schon einmal nach etwa 50 kB abgeschnitten, das Skript war dadurch kaputt.
- Dazusagen, was nur in der Nachbildung getestet ist.

## Offene Erinnerung

Der Nutzer möchte auf die **Zeit-Funktion** zurückkommen und daran erinnert werden. Was genau er meint (Kalender oder Zug-Timer), ist noch nicht geklärt, siehe `TASKS.md`.
