# Gegenprüfung von Claude zu REVIEW_CHATGPT.md

Stand: 31.12.2026 · Zweig `entwicklung/mod-7.1-browser-8.1` · Basis `53ea467`

Beide Patches ließen sich sauber anwenden und liegen als eigener Commit unverändert vor. Danach wurden sie überarbeitet. Zur Gegenprobe laufen die 19 neuen Prüfungen (`tests/mod.sicherheit.test.js`, je für Jumpgate und alten Tisch) auch gegen die alten Fassungen: In 7.0 schlagen 17 von 19 an, im unveränderten Kandidaten 14 von 19. Ein Teil davon prüft Punkte, die ChatGPT selbst als offen gekennzeichnet hatte.

## Ergebnis je Fund

| Nr. | Urteil | Stand in 7.1 / 8.1 |
|---|---|---|
| A1 | bestätigt | behoben. Die zusätzliche Bedingung `.message.whisper` ist wieder raus, siehe unten |
| A2 | bestätigt | behoben. Rest: Rundenzähler, siehe „Offen“ |
| A3 | bestätigt | behoben |
| A4 | bestätigt | behoben, Anzeigenummern je Seite ohne Lücken und begrenzt |
| A5 | bestätigt | behoben: eigene Nummern und Stände für Spieler, gespeicherte Nummern bleiben unverändert |
| A6 | bestätigt | behoben. „Alle Spieler“: bedienen ja, persönliche Hinweise nein |
| A7 | bestätigt | behoben, dazu Bremse von 2 Sekunden für den ganzen Journalabruf |
| A8 | bestätigt | behoben |
| A9 | bestätigt | behoben: Bestätigung `ok`/`no`, der Entwurf bleibt bis dahin stehen |
| A10 | bestätigt | behoben: Konzentration und Fehlschläge kommen zurück. Wurde inzwischen weitergewürfelt, bekommt die SL einen Hinweis |
| A11 | bestätigt | behoben |
| A12 | plausibel | Patch übernommen. Der Gewinn beim Zeichnen ist **nicht gemessen** |
| A13 | bestätigt | behoben, langsame Bilder erscheinen weiterhin |
| B1 | teilweise | SL sicher über `/w gm`, Umbenennen wirkt sofort. Spieler werden gewarnt statt abgeschaltet |
| B2 | bestätigt | behoben für Seiten und Ebenen. Nebel und Sichtlinien werden weiterhin nicht berücksichtigt |
| B3 | Vorsorge | neue und vorhandene SL-Markierungen eingeschränkt. Verhalten von Roll20 unbestätigt |
| B4 | bestätigt | Rückgriff auf Attribute. Fehlender Rettungsbonus zählt weiter als 0 mit Hinweis |
| B5 | bestätigt | gemessen, nicht optimiert (siehe unten, T5) |
| B6 | offen | unverändert, siehe „Offen“ |

## Was am Kandidaten geändert werden musste

1. **Getrennte Gruppen:** Figuren auf der zweiten Seite galten als geheim. Meldungen wie „bei 0 TP“ kamen dort nicht mehr an, und die SL sah diese Figuren als verdeckt. Dazu wäre bei Pia „Du bist am Zug“ erschienen, wenn auf der anderen Seite jemand dran war.
2. **Kartenebene:** Tokens auf der Ebene `map` verschwanden aus der Leiste.
3. **Flüstername:** Heißt ein Spieler wie eine gemeinsam gesteuerte Figur, hätte er gar keine Leiste mehr bekommen.
4. **„Alle Spieler“:** Bei gemeinsam gesteuerten Figuren bekam jeder „Du bist dran“, und jeder wurde zum Würfeln aufgefordert.
5. **Klasse `.message.whisper`:** Ob echte Flüsternachrichten in Roll20 so heißen, ist nicht belegt. Wäre es anders, liefe das Interface gar nicht. Zufallszahl und Schlüssel sichern den Weg schon ab.
6. **Fremde technische Nachrichten** blieben als Zeichensalat im Chat stehen.
7. **Langsame Porträts** über 8 Sekunden wären nie erschienen.
8. **Horde:** Jeder Gegner meldete seine Initiative einzeln.
9. **Abgleich je Spieler:** Die Liste wird jetzt je Seite nur einmal berechnet.

Zusätzlich gefunden: Ein alter Hinweis konnte einen neuen mit gleichem Text vorzeitig wegräumen (behoben).

## Tests

`npm test` am 31.12.2026: alles bestanden, Exit 0. Nur Nachbildung, **nicht** im echten Roll20.

| Messung | 7.0 / 8.0 | 7.1 / 8.1 |
|---|---|---|
| Mod im Leerlauf, 5 Läufe, 200 Tokens, 5 Personen | 0,34 bis 0,48 ms je Sekunde | 0,58 bis 0,72 ms je Sekunde |
| Browser im Leerlauf, 3 Läufe, mit Testseite | 148 bis 199 ms je Sekunde | 168 bis 194 ms je Sekunde |

Die Mod rechnet etwas mehr, weil sie jetzt je Empfänger prüft. Beim Browser liegt der Unterschied in der Messschwankung.

## Offen

- **Rundenzähler:** Beginnt eine Runde mit einem verdeckten Gegner, springt die Runde für alle sichtbar um, während weiter die letzte sichtbare Figur markiert ist. Daraus lässt sich ein verdeckter Zug erraten.
- **Weiterschalten:** Drückt ein Spieler „Nächster Zug“, während ein Verdeckter dran ist, passiert bei ihm nichts. Die SL bekommt einen Hinweis. Vorher verschwand der Knopf und verriet damit den Zug. Entscheidung des Nutzers.
- **B1:** Bei Namensgleichheit unter Spielern kann eine Nachricht samt Schlüssel beim Falschen landen. Sie enthält nichts Geheimes der SL, aber damit ließen sich Nachrichten an diese Person fälschen.
- **B6:** `amazonaws.com` ist weit gefasst. Ältere Roll20-Bilder können dort liegen, deshalb erst mit echten Bildadressen prüfen.
- **Im echten Roll20 zu prüfen:** SL-Markierungen (B3), getrennte Gruppen (Form von `playerspecificpages`), beide Charakterbögen, Zustellung bei gleichen Namen.
