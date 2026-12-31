# Offene Entwicklungsaufgaben

Status: `offen` · `in Arbeit (KI, Datum)` · `wartet auf Nutzer` · `erledigt`

## Wartet auf den Nutzer

| Nr. | Aufgabe | Status |
|---|---|---|
| T1 | Ergebnisse des Praxistests sammeln (Liste unten) | wartet auf Nutzer |
| T2 | Zeit-Funktion: Kalender oder Zug-Timer, was soll anders werden? | wartet auf Nutzer |
| T16 | Korrekturrunde 8.5 / 9.5 zu K1 bis K7 freigeben (`REVIEW_CLAUDE_5.md`), vor dem Praxistest T7 | wartet auf Nutzer |
| T7 | Mod 8.4 / Browser-Skript 9.4 in einer Spielkopie testen und freigeben oder ablehnen (Liste unten) | wartet auf Nutzer |

### Test der Fassung 8.4 / 9.4 zu T7

- [ ] Beide Teile aktualisiert, Leiste erscheint bei SL und Spieler
- [ ] Vorhandenes Journal, Beute und Kalender sind vollständig
- [ ] Notiz speichern: „Notiz gespeichert“ erscheint
- [ ] Münzen und Gegenstand eintragen: Die Felder leeren sich kurz danach, nichts steht doppelt da
- [ ] Beim Spieler kurz das Internet trennen, Notiz speichern, wieder verbinden und unverändert noch einmal speichern: nur ein Eintrag
- [ ] Verdeckter Gegner am Zug: beim Spieler ändert sich nichts, auch nicht die Rundenzahl
- [ ] Zustand geben: Symbol erscheint am Token, zählt mit und verschwindet am Ende
- [ ] Zustand eines NSC: Spieler sehen nichts, nach 👁 sehen sie ihn in der Leiste und am Token
- [ ] Zustand einer Spielerfigur (Bogen 2014 und 2024): Alle sehen ihn, es kommt kein Hinweis „nicht erkennbar“
- [ ] NSC, den ein Spieler steuert, mit Konzentration und Schaden: Nur die SL wird zum Würfeln aufgefordert
- [ ] Zwei Zustände, einer davon mit 1 Runde, danach ein verdeckter Gegner: Beim Spieler ändert sich nichts
- [ ] Eigene Statussymbole am Token bleiben dabei stehen
- [ ] Gegnerbögen öffnen sich, wenn NSC Initiative haben, beim Spieler nicht
- [ ] Werte mit dem echten Bogen vergleichen, je ein NSC mit Bogen 2014 und 2024
- [ ] Gegnerbögen minimieren, ausblenden, verschieben, Größe ändern
- [ ] Aus dem Gegnerbogen würfeln, Schaden eintragen, ganzen Bogen öffnen (↗)
- [ ] SL-Pointer auf einer anderen Seite: beim Spieler nichts zu sehen
- [ ] SL-Markierung auf der Karte: der Spieler sieht sie nicht
- [ ] Getrennte Gruppen: Jeder sieht nur seine Seite, Runde und Marker ändern sich nur bei eigenen Zügen
- [ ] Zwei gleiche Gegner: Der Wurf nennt die Figur, die am Zug ist
- [ ] Wert im NSC-Bogen ändern und würfeln: Die Mod lädt neu und bittet um einen zweiten Klick
- [ ] Initiative und Rettungswurf mit Bogen 2014 und 2024
- [ ] Flächenschaden auf eine konzentrierte Figur, dann „Alles zurücknehmen“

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
| T5 | Leerlauf des Browser-Skripts senken (im Test rund 140 bis 180 ms je Sekunde, Messung enthält die Testseite) | offen |
| T6 | Tests automatisch bei jedem Push laufen lassen, auf GitHub | offen |

| T9 | Erlaubte Bildadressen enger fassen (B6), vorher echte Adressen sammeln | offen |

T5, T6 und T9 sind Vorschläge, der Nutzer hat sie nicht beauftragt.

## Zuletzt erledigt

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
