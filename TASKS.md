# Offene Entwicklungsaufgaben

Status: `offen` · `in Arbeit (KI, Datum)` · `wartet auf Nutzer` · `erledigt`

## Wartet auf den Nutzer

| Nr. | Aufgabe | Status |
|---|---|---|
| T1 | Ergebnisse des Praxistests sammeln (Liste unten) | wartet auf Nutzer |
| T2 | Zeit-Funktion: Kalender oder Zug-Timer, was soll anders werden? | wartet auf Nutzer |
| T7 | Praxistest: Mod 8.5 / Browser-Skript 9.6 in einer Spielkopie nach `TESTANLEITUNG.md`, Ergebnisse unten eintragen | wartet auf Nutzer |
| T18 | Datenumzug in einer eigenen Kopie prüfen nach `DATENUMZUG.md`, Ergebnis des Vergleichs melden. Das Werkzeug ist fertig (`werkzeuge/`) | wartet auf Nutzer |

### Ergebnisse des Praxistests zu T7 (nur echtes Roll20)

Nummern wie in `TESTANLEITUNG.md`. Laufender Praxistest; keine Freigabe.

| Nr. | Ergebnis | Bemerkung |
|---|---|---|
| B6 / P04 | Änderungsauftrag des Projektleiters, 01.01.2027 | Roll20-Statussymbole bevorzugen; nur fehlende Symbole ergänzen. Änderungen direkt am Token und in der Leiste in beide Richtungen synchronisieren. Noch nicht umgesetzt, keine Aussage zum ursprünglichen B6-Erhaltstest. |

### Vorgabe zur Statusverwaltung (P04)

- Bestehende Standard- und kampagneneigene Marker anhand eindeutiger Tags verwenden; keine doppelten Marker erzeugen. Unbekannte oder nicht zugeordnete Marker erhalten. Nur für fehlende Zustände neue Symbole vorsehen.
- Setzen, Entfernen und Ändern der am Marker darstellbaren Rundenzahl am Token und in der Leiste synchronisieren; unbeabsichtigte Rückkopplung und Verlust bestehender Zustandsdauer verhindern. Mehrdeutige Zuordnungen nicht erraten.
- P03 (Spieler können eigene Figuren nicht mit Zuständen versehen) bei der Berechtigungsprüfung berücksichtigen. Keine fremden Figuren ändern lassen; Geheimhaltung und individuelle NSC-Freigabe erhalten. Native Marker können unmittelbar für Spieler sichtbar sein: Geheimhaltung am echten Tisch gesondert prüfen, keine Garantie allein durch nachträgliches Entfernen.
- Akzeptanztests: Standard- und eigene Marker, manuelles Setzen/Entfernen und Daueränderung in beiden Richtungen, fremde Marker, mehrere Tokens eines Bogens, Spielerrechte, NSC-Freigabe, Neustart und keine Ereignisschleife; beide Tischarten und beide Bogengenerationen.
- Umsetzung offen. Testbasis 8.5/9.6 während der laufenden Ergebnissammlung nicht austauschen. Keine Quellcodeänderung durch diesen Eintrag.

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

Phase 4, erst nach dem Praxistest und nur nach Messwerten.

| Nr. | Aufgabe | Status |
|---|---|---|
| T5 | Leerlauf des Browser-Skripts senken (im Test rund 140 bis 240 ms je Sekunde, Messung enthält die Testseite) | offen |
| T6 | Tests automatisch bei jedem Push laufen lassen, auf GitHub | offen |
| T19 | L4: Speicherkennung, die als Zahl beschädigt ist, beim Start aussortieren (`REVIEW_CLAUDE_6.md`) | zurückgestellt |
| T9 | Erlaubte Bildadressen enger fassen (B6), vorher echte Adressen sammeln | offen |

T5 und T6 sind für Phase 4 vorgesehen. T9 ist ein Vorschlag, nicht beauftragt.

## Zuletzt erledigt

- **T20:** Zusammenarbeit auf GitHub umgestellt, Dokumente angepasst (01.01.2027)
- **T17:** Gegenprüfung 6 von ChatGPT, L1 bis L3 behoben (Browser-Skript 9.6, 31.12.2026), `REVIEW_CLAUDE_6.md`
- **T16:** K1 bis K7 behoben (Mod 8.5, Browser-Skript 9.5, 31.12.2026), `REVIEW_CLAUDE_5.md`. Feature-Freeze und Fahrplan verankert
- **T15:** Vierte Gegenprüfung umgesetzt (Mod 8.4, Browser-Skript 9.4, 31.12.2026), `REVIEW_CLAUDE_4.md`
- **T14:** Dritte Gegenprüfung umgesetzt (Mod 8.3, Browser-Skript 9.3, 31.12.2026), `REVIEW_CLAUDE_3.md`
- **T13:** Zustände von NSC je Token freigeben (Mod 8.2, Browser-Skript 9.2, 31.12.2026)
- **T12:** Gegenprüfung von ChatGPT umgesetzt (Mod 8.1, Browser-Skript 9.1, 31.12.2026), `REVIEW_CLAUDE_2.md`
- **T8:** Verdeckte Züge verraten sich nicht über die Rundenzahl, sonst läuft alles normal weiter (Mod 7.2, 31.12.2026)
- **T11:** Gegnerbögen für die SL (Mod 8.0, Browser-Skript 9.0, 31.12.2026)
- **T10:** Zustände erscheinen als Symbol am Token (Mod 7.3, 31.12.2026)
- **T4:** Audit und Sicherheitstest brechen bei schlechten Werten ab (31.12.2026)
- Gegenseitiges Code-Review 7.1 / 8.1, noch nicht freigegeben (31.12.2026)
- **T3:** ChatGPT hat Zugriff auf das Repository `Skyfaller89/Roll20-Interface-Mod` (31.12.2026)
- Leiste auf der Karte entfernt, nur noch Kombination aus Mod und Tampermonkey (Mod 7.0)
- Doppelte Leiste bei der SL behoben (Mod 7.0)
- Porträts werden bei Ladefehlern erneut versucht, Start meldet sich sofort (Browser-Skript 8.0)
- Skript läuft beim Mitspieler, vom Nutzer am 30.12.2026 bestätigt
