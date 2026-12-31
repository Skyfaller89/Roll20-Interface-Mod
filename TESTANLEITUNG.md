# Testanleitung: Mod 8.5 und Browser-Skript 9.6

Für den Praxistest im echten Roll20. Die Fassung ist **nicht freigegeben** und gehört nur in eine Kopie des Spiels.

## Vorher lesen

- **Tampermonkey gilt für alle Spiele.** Solange 9.6 im Browser steckt, läuft es auch in eurer echten Kampagne, wo noch Mod 7.0 aktiv ist. Beides passt nicht zusammen. Am sichersten ist ein **eigenes Browserprofil** nur für den Test, mit eigenem Tampermonkey. Sonst vor dem nächsten Spielabend zurück auf 8.0 (siehe „Zurück zur alten Fassung“).
- **Die Kopie kann leer beginnen.** Roll20 kann Mod-Skripte mitkopieren. Ob auch Journal, Beute, Kalender und Marker von Interface Update mitkommen, ist nicht bekannt. Fehlen sie, ist das kein Fehler. Im Original bleibt alles, wie es ist.
- **Nur erfundene Notizen** zum Testen nehmen, keine echten Geheimnisse der Kampagne.
- **Sofort abbrechen**, wenn ein Spieler etwas Geheimes sieht oder etwas doppelt gebucht wird. Bildschirmfoto machen und melden.
- Ob die Daten der echten Kampagne den Wechsel auf 8.5 überstehen, zeigt dieser Test **nicht**. Dafür gibt es einen eigenen Plan (`DATENUMZUG.md` im Projekt).

## Aufbauen

1. In Roll20 das Spiel öffnen und mit „Copy Game“ kopieren. Der Kopie einen eindeutigen Namen geben, zum Beispiel „TEST Interface Update“.
2. In der **Kopie** die Mod-Skripte öffnen. Ist „Interface Update“ oder „IniLeiste“ schon da, dessen Inhalt durch `InterfaceUpdate.js` ersetzen, sonst ein neues Skript anlegen. Speichern. Es darf nur ein Eintrag davon aktiv sein.
3. In Tampermonkey das vorhandene „Interface Update“ öffnen, den ganzen Text durch `InterfaceUpdate-Overlay.user.js` ersetzen und speichern. Das macht jeder, der mittestet.
4. Die Kopie neu laden. Im Chat steht „Interface Update 8.5 läuft“, danach erscheint die Leiste.

Bereitlegen: je eine Spielerfigur und einen NSC mit Bogen 2014 und mit Bogen 2024, dazu mindestens ein Spieler an einem anderen Rechner. Ein zweites Roll20-Konto geht auch.

## So trägst du Ergebnisse ein

Hinter jede Nummer: **ok**, **Fehler** oder **nicht getestet**. Bei Fehlern kurz dazu: was gemacht, was erwartet, was passiert, SL oder Spieler, Bogen 2014 oder 2024. Ein Bildschirmfoto hilft sehr.

Wenig Zeit? Dann zuerst alles mit ★.

## A · Start und Bögen

| Nr. | Machen | Richtig ist |
|---|---|---|
| A1 ★ | SL und Spieler öffnen die Kopie | Jeder sieht die Leiste genau einmal, gleiche Reihenfolge |
| A2 ★ | Initiative würfeln, Bogen 2014 | Der Bonus stimmt mit dem Bogen überein |
| A3 ★ | Initiative würfeln, Bogen 2024 | Der Bonus stimmt mit dem Bogen überein |
| A4 | Heiltrank mit beiden Bögen | TP steigen richtig, nicht über das Maximum |
| A5 | Rettungswurf bei Flächenschaden mit beiden Bögen | Der Bonus stimmt |

## B · Zustände

| Nr. | Machen | Richtig ist |
|---|---|---|
| B1 ★ | Spielerfigur bekommt „Vergiftet“, einmal Bogen 2014, einmal 2024 | Alle sehen es in der Leiste und am Token. Kein Hinweis „nicht erkennbar“ |
| B2 ★ | NSC bekommt „Vergiftet“ | Nur die SL sieht es, beim Spieler weder Leiste noch Symbol |
| B3 ★ | SL gibt genau diesen NSC mit 👁 frei | Der Spieler sieht es jetzt. Andere NSC bleiben verborgen |
| B4 | Freigabe wieder zurücknehmen | Beim Spieler verschwindet es überall |
| B5 | Zustand mit 1 Runde | Zählt mit und verschwindet am Ende samt Symbol |
| B6 | Token hat schon ein eigenes Statussymbol | Es bleibt stehen |
| B7 ★ | Zwei Tokens mit demselben NSC-Bogen, nur eins freigeben | Der Spieler sieht nur die Zustände des freigegebenen |
| B8 | NSC, den ein Spieler steuert, bekommt einen Zustand | Auch dieser Spieler sieht ihn erst nach 👁 |

## C · Verdeckte Gegner und Seiten

| Nr. | Machen | Richtig ist |
|---|---|---|
| C1 ★ | Gegner auf der SL-Ebene ist am Zug | Beim Spieler ändert sich nichts: keine Figur, keine Rundenzahl, kein Marker, keine Meldung |
| C2 ★ | Alles sichtbar, weiterschalten | Die nächste Figur ist dran, bei allen gleich |
| C3 | Zwei Spieler auf verschiedenen Seiten | Jeder sieht nur die Figuren seiner Seite |
| C4 | SL-Pointer und SL-Ping auf einer anderen Seite | Der Spieler sieht nichts davon |
| C5 ★ | Figur mit zwei Zuständen ist am Zug, einer davon mit 1 Runde. Danach ist ein verdeckter Gegner dran, dann zurück | Beim Spieler bleiben Zustände, Reihenfolge, Marker und Uhr unverändert |
| C6 | Ein Spieler wechselt während des Kampfs die Seite | Seine Leiste passt zur neuen Seite |

## D · Initiative und Gegnerbögen

| Nr. | Machen | Richtig ist |
|---|---|---|
| D1 ★ | NSC zur Initiative hinzufügen | Der Bogen öffnet sich bei der SL, beim Spieler nicht |
| D2 ★ | Werte mit dem echten Bogen vergleichen, 2014 und 2024 | RK, TP, Attribute und Angriffe stimmen. Fehlendes ist als fehlend erkennbar, nichts ist falsch |
| D3 | Aus dem Fenster würfeln | Der Wurf nennt die richtige Figur und den richtigen Bonus |
| D4 | Angriffsbonus im Bogen ändern, sofort würfeln, mit 2014 und 2024. Danach die Reihenfolge der Angriffe ändern und noch einmal | Nie ein falscher Bonus. Wird die Änderung bemerkt, lädt das Fenster neu und bittet um einen zweiten Klick |
| D5 | Fenster minimieren, ausblenden, verschieben | Klappt und bleibt nach dem Neuladen so |

## E · Konzentration und Schaden

| Nr. | Machen | Richtig ist |
|---|---|---|
| E1 ★ | Konzentrierte Figur bekommt Schaden, auch ein NSC, den ein Spieler steuert | Der Wurf wird angefordert. Bei einem nicht freigegebenen NSC sieht das nur die SL, auch im Chat |
| E2 ★ | Konzentration geht durch Flächenschaden verloren, dann „Alles zurücknehmen“ | TP und Konzentration sind wieder da |
| E3 | Wie E2, aber vor dem Zurücknehmen die Konzentration von Hand neu setzen und löschen | Sie bleibt gelöscht, nur die TP kommen zurück |
| E4 | Wie E3, aber einfach alle Zustände löschen | Ebenso |

## F · Journal und Beute

| Nr. | Machen | Richtig ist |
|---|---|---|
| F1 ★ | Spieler schreibt eine Notiz | „Notiz gespeichert“, die SL sieht sie |
| F2 ★ | SL schreibt ins SL-Journal | Der Spieler sieht nichts davon |
| F3 ★ | Zweimal schnell hintereinander dieselbe Schnellnotiz | Beide stehen im Journal |
| F4 | 10 Gold und einen Gegenstand eintragen | Genau einmal gebucht, die Felder leeren sich |
| F5 | Verdeckte Beute anlegen, später freigeben | Der Spieler sieht sie erst nach der Freigabe |
| F6 ★ | Als SL eine geheime und gleich danach eine öffentliche Schnellnotiz | Der Spieler sieht nur die öffentliche |

## G · Verbindung

Vorher aufschreiben, was schon im Journal und in der Kasse steht. Nach dem Wiederverbinden zuerst **nicht** neu laden, sonst sind nicht gespeicherte Notizen weg.

| Nr. | Machen | Richtig ist |
|---|---|---|
| G1 ★ | Beim Spieler das Internet trennen, Notiz speichern, wieder verbinden, unverändert noch einmal speichern | Die Notiz steht genau einmal da |
| G2 ★ | Dasselbe mit 5 Gold, danach mit einem Gegenstand | Genau einmal gebucht |
| G3 | Derselbe Spieler öffnet zwei Tabs | Beide zeigen die Leiste und bleiben aktuell |
| G4 | Alle laden gleichzeitig neu | Bei jedem kommt die Leiste wieder |
| G5 ★ | Als SL offline: geheime Notiz „A“, dann öffentliche Notiz „B“ speichern. Verbinden, beide nacheinander noch einmal speichern | Sie kommen einzeln zurück, jede mit ihrem Haken. Jede steht genau einmal da, „A“ sieht der Spieler nicht |
| G6 | Zwei Spieler geben sich denselben Namen, danach einen ändern | Ihre Leiste pausiert mit Hinweis und kommt danach vollständig wieder, ohne fremde Daten |
| G7 ★ | Journal, Beute und Kalender anlegen, dann die Mod in der Kopie neu starten | Alles ist noch da, nichts doppelt |

## H · Bedienung und Tempo

| Nr. | Machen | Richtig ist |
|---|---|---|
| H1 | Pointer und Ping | Richtige Farbe, richtige Stelle, auch nach Zoomen |
| H2 | F8, Augen-Knopf, Zurücksetzen | Die Ansicht wechselt und lässt sich zurückholen |
| H3 | Neue Oberfläche durchklicken | Jeder Knopf löst die passende Roll20-Funktion aus |
| H4 ★ | 30 Minuten normal spielen | Kein Ruckeln, die Leiste folgt zügig |

Für H4 bitte notieren: Browser, Zahl der Spieler und Tokens, und die CPU-Auslastung des Tabs (Edge: Umschalt + Esc), einmal in Ruhe und einmal im Kampf.

## Zurück zur alten Fassung

In Tampermonkey den Text durch die Datei aus dem Ordner `Zurueck-auf-7.0-8.0` ersetzen, speichern, Roll20 neu laden. An der Mod im echten Spiel ist nichts zu tun, solange du sie dort nicht ausgetauscht hast. Die alten Skripte sind keine Sicherung deiner Spieldaten.

## Ergebnis

| | |
|---|---|
| Datum, Teilnehmer | |
| Tisch (Jumpgate oder alt) | |
| Fehler (Nummer und Beschreibung) | |
| Nicht getestet | |
| Gesamteindruck | |

Ergebnisse aus dem echten Roll20 kommen in `TASKS.md` unter T7, getrennt von den Ergebnissen der Nachbildung.
