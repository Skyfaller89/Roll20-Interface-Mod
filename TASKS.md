# Offene Entwicklungsaufgaben

Status: `offen` · `in Arbeit (KI, Datum)` · `wartet auf Nutzer` · `erledigt`

## Wartet auf den Nutzer

| Nr. | Aufgabe | Status |
|---|---|---|
| T1 | Ergebnisse des Praxistests sammeln (Liste unten) | wartet auf Nutzer |
| T2 | Zeit-Funktion: Kalender oder Zug-Timer, was soll anders werden? | wartet auf Nutzer |
| T3 | ChatGPT Zugriff auf das Repository `Skyfaller89/Roll20-Interface-Mod` geben (Claude hat ihn) | wartet auf Nutzer |

### Praxistest zu T1

- [ ] Leiste erscheint bei SL und Mitspieler genau einmal, gleiche Reihenfolge
- [ ] Porträt „K“ wird jetzt als Bild geladen
- [ ] Verdeckte Gegner sieht nur die SL
- [ ] Marker wandert zum Token am Zug und passt sich der Größe an
- [ ] Pointer und Ping kommen beim anderen an, in der richtigen Farbe und an der richtigen Stelle
- [ ] Heiltrank und Initiative mit Bogen 2014
- [ ] Heiltrank und Initiative mit Bogen 2024
- [ ] Konzentration, Todesrettung und Flächenschaden mit beiden Bögen
- [ ] Journal: Eintrag des Spielers kommt an, SL-Einträge bleiben verborgen
- [ ] Beute und Kalender
- [ ] F8, Augen-Knopf und Zurücksetzen
- [ ] Neue Oberfläche: Jeder Knopf löst die richtige Roll20-Funktion aus

## Technik

| Nr. | Aufgabe | Status |
|---|---|---|
| T4 | `mod.audit.js` und `overlay_sicherheit.py` bei schlechten Werten abbrechen lassen, statt nur auszugeben | offen |
| T5 | Leerlauf des Browser-Skripts senken (im Test rund 140 bis 180 ms je Sekunde, Messung enthält die Testseite) | offen |
| T6 | Tests automatisch bei jedem Push laufen lassen, auf GitHub | offen |

T4 bis T6 sind Vorschläge von Claude, der Nutzer hat sie nicht beauftragt.

## Zuletzt erledigt

- Leiste auf der Karte entfernt, nur noch Kombination aus Mod und Tampermonkey (Mod 7.0)
- Doppelte Leiste bei der SL behoben (Mod 7.0)
- Porträts werden bei Ladefehlern erneut versucht, Start meldet sich sofort (Browser-Skript 8.0)
- Skript läuft beim Mitspieler, vom Nutzer am 30.12.2026 bestätigt
