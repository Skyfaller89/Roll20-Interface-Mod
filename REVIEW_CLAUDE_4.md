# Bewertung von Claude zu GEGENPRUEFUNG_CHATGPT_4.md

Stand: 31.12.2026 · Zweig `entwicklung/mod-7.1-browser-8.1` · Basis `ecc88a4` · Ergebnis: Mod 8.4, Browser-Skript 9.4, **nicht freigegeben**

`GEGENPRUEFUNG_CHATGPT_4.md` liegt unverändert im Repository. Alle sechs Befunde treffen zu und ließen sich nachstellen. J1, J2, J4, J5 und J6 sind behoben, bei J3 bleibt eine Grenze von Roll20.

| Nr. | Test gegen `ecc88a4` | Test gegen 8.4 / 9.4 | Stand |
|---|---|---|---|
| J1 | gelöschtes Blind bleibt sichtbar | bestanden | **behoben** |
| J2 | Zustand nach Umbenennung noch sichtbar | bestanden | **behoben** |
| J3 | 8 offene Abfragen | höchstens 4, dazu 4 für Spieler | **behoben, mit Grenze** |
| J4 | Mod: nur 5 Tabs. Browser: nach 8 Versuchen Schluss | bestanden | **behoben** |
| J5 | Mod: zwei Einträge. Browser: neue Kennung beim Wiederholen | bestanden | **behoben** |
| J6 | Blind vor Konzentration | bestanden | **behoben** |

## J1

- **Ursache:** `changeEffects` änderte nur neue Listen (`h.list`, `undo[].was`). Einträge aus 8.1 und 8.2 enthalten nur `names`/`gone`. `shownEffects` und `untickEffects` rechneten den gelöschten Zustand daraus wieder herbei.
- **Änderung:** `renewFx` rechnet alte Einträge beim Start einmal in ganze Listen um, vom neuesten zum ältesten. Danach gibt es nur noch eine Form.
- **Geprüft:** alles löschen, einzeln löschen (abgelaufener und laufender Zustand), nichts löschen, jeweils mit 8.1/8.2-Ansicht und ohne, danach zurück. Beschädigte Altstände stören nicht.
- **Grenze:** Die ursprüngliche Stelle eines abgelaufenen Zustands steht im Altstand nicht. Er kommt ans Ende, wie 8.2 ihn auch gezeigt hat. Für die Spieler ändert sich dadurch nichts.

## J2

- **Ursache:** Die Mod sah bei Änderungen nur auf den neuen Namen. `old_npc` ist keine Rollenangabe, also blieb der Zwischenspeicher bis zu 30 Sekunden stehen.
- **Änderung:** Der alte Name aus dem Ereignis zählt mit. Zusätzlich sieht `sheetInfo` bei jedem Aufruf nach, ob die gefundenen Attribute noch Namen und Wert haben. Damit wirkt es auch, wenn Roll20 kein Ereignis schickt.
- **Geprüft:** mit und ohne Ereignis, beide Richtungen, 2014, 2024, Widerspruch, Festlegung und Freigabe durch die SL, nur eine Rückfrage.
- **Grenze:** Kommt ohne Ereignis eine Angabe **neu** dazu, wird sie nach höchstens 30 Sekunden erkannt. Bis dahin bleibt es bei der bisherigen Einstufung. Das betrifft auch ein nachträglich ergänztes `npc=1`.

## J3

- **Ursache:** Nach vier Sekunden wurde der Platz frei, die Abfrage selbst blieb offen. Gezählt wurde nur, worauf noch jemand wartet.
- **Änderung:** Eigene Warteschlange statt `limiter` für `getSheetItem`. Gezählt werden die **offenen** Abfragen: höchstens vier für Gegnerbögen, vier weitere bleiben für Würfe der Spieler frei, nie mehr als vier zugleich aktiv. Sind nur noch verlorene im Weg, geht es sofort ohne Bogenabfrage weiter, mit den Werten aus den Attributen. Ein schweigender Bogen wird immer länger übergangen (10 Sekunden bis 10 Minuten), bis er antwortet. Eine verspätete Antwort gibt den Platz frei, ihr Wert wird verworfen.
- **Grenze:** `getSheetItem` lässt sich nicht abbrechen. Eine strikte Obergrenze und garantierter Fortschritt gehen deshalb nicht zusammen. Gewählt ist: Was nach 60 Sekunden noch offen ist, zählt nicht mehr mit. Antwortet Roll20 nie wieder, können so höchstens acht Abfragen je Minute dazukommen, und nur, solange jemand Bögen öffnet oder würfelt. Ohne die Frist wären nach vier toten Abfragen Gegnerbögen bis zum Neustart nur noch aus Attributen lesbar.
- `loadFoe` und `rollFoe` sind unverändert, Generation, Rolle, Token und `rev` werden weiter geprüft.

## J4

- **Ursache:** Die Mod merkte sich fünf Kennungen. Das Browser-Skript gab nach acht Versuchen (rund einer Minute) für immer auf.
- **Änderung:** Bewusste Obergrenze **zwölf** Tabs je Spieler. Das Browser-Skript meldet sich nach den schnellen Versuchen einmal je Minute weiter, ohne neue Hinweise. Ein verdrängter Tab bekommt seinen Schlüssel damit spätestens eine Minute nach der Pause, auch nach einem Neustart der Mod.
- **Folge:** Läuft die Mod gar nicht, schickt das Skript einmal je Minute einen Befehl ohne Wirkung.

## J5

- **Ursache:** Zwei Stellen. Die Mod merkte sich erledigte Vorgänge nicht, und das Browser-Skript vergab bei jedem Versuch eine neue Kennung. Eine Korrektur nur in der Mod hätte im echten Ablauf nichts bewirkt.
- **Änderung in der Mod:** `state.IniLeiste.done` hält je Spieler die letzten 20 erledigten Vorgänge fest (Kennung und Prüfsumme). Gleiches wird nur noch einmal bestätigt. Gleiche Kennung mit anderem Inhalt ist ein neuer Vorgang. Abgelehntes gilt nicht als erledigt. Mehrteilige Texte werden je Tab getrennt gesammelt, bisher löschten sich zwei Tabs gegenseitig.
- **Änderung im Browser:** Unveränderter Inhalt ohne Bestätigung geht mit derselben Kennung noch einmal. Beute wartet jetzt wie Text auf die Bestätigung: Münzen und Gegenstände bleiben bis dahin im Feld stehen.
- **Grenze:** Ändert jemand den Text nach einem verlorenen Speichern und schickt ihn dann, entstehen zwei Einträge. Die Mod kann nicht wissen, dass es derselbe Entwurf war. Das gilt auch für eine Notiz, deren Markierung beim zweiten Mal an eine andere Stelle gesetzt wird.
- Ob Roll20 diese Ereignisfolge wirklich liefert, ist weiter offen. Der Annahmestopp während der Namenspause ist unverändert.

## J6

- **Ursache:** Die Rücknahme hängte die Konzentration ans Ende.
- **Änderung:** `loseConc` merkt sich je Liste Restdauer und Nachbarn, `backInPlace` setzt sie dort wieder ein, in den echten Zuständen, der sichtbaren Ansicht und im Verlauf. Eine inzwischen neu begonnene Konzentration bleibt, Änderungen von Hand ebenso.

## Tests

| Prüfung | Ergebnis |
|---|---|
| `npm test` mit Lint und Browser-Tests, 31.12.2026, **nur Nachbildung** | Exit 0, Jumpgate und alter Tisch |
| Rechte und Sicherheit | 60 je Tischart, 7 davon neu |
| Neue gegen Mod 8.3 | 6 von 7 schlagen in beiden Tischarten an. Die siebte (beschädigte Altstände) sichert nur die neue Umrechnung ab |
| `tests/overlay_speichern.py`, neu, 3 Prüfungen | bestanden, gegen Browser-Skript 9.3 schlagen alle 3 an |
| Mod im Leerlauf | 0,70 bis 0,79 ms je Sekunde |
| Browser im Leerlauf, mit Testseite | 172 bis 237 ms je Sekunde, 9.3 im direkten Vergleich 199 bis 200 |
| Ausgelassen | keine |
| **Echtes Roll20, echte Bögen** | **nicht geprüft** |

Geändert an bestehenden Tests: In `tests/mod.test.js` sucht eine Hilfsfunktion die letzte Beute-Nachricht jetzt ausdrücklich, weil danach noch die neue Bestätigung kommt. Keine Prüfung wurde abgeschwächt.
