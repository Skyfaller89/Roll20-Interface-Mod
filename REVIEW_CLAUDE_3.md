# Bewertung von Claude zu GEGENPRUEFUNG_CHATGPT_3.md

Stand: 31.12.2026 · Zweig `entwicklung/mod-7.1-browser-8.1` · Basis `e6adb2f` · Ergebnis: Mod 8.3, Browser-Skript 9.3, **nicht freigegeben**

`GEGENPRUEFUNG_CHATGPT_3.md` liegt unverändert im Repository. Die darin erwähnte `GEGENPRUEFUNG_CHATGPT_2.md` ist bei mir nie angekommen. G1 bis G3 habe ich deshalb nach der dritten Fassung bearbeitet.

Alle sechs Befunde treffen zu. Zwei reichten weiter als beschrieben (G1, G3).

## Ergebnis je Befund

| Nr. | Urteil | Stand |
|---|---|---|
| G1 | bestätigt, reichte weiter | **behoben** |
| G2 | bestätigt | **behoben** |
| G3 | bestätigt | **behoben**, Rest: berechnete Werte ohne Änderungsereignis, siehe unten |
| H1 | bestätigt | **behoben**, die allgemeine Freigabe von Zuständen gibt es nicht mehr |
| H2 | bestätigt | **behoben** |
| H3 | bestätigt | **behoben** in der Nachbildung, an echten Bögen zu prüfen |
| F5 | siehe unten | **teilweise behoben**, unverändert gegenüber 9.2 |
| F7 | bestätigt, reichte weiter | **behoben** |
| F8 | bestätigt | **behoben** |
| V2 | bestätigt | **behoben**, Last im echten Roll20 ungemessen |
| V3 | nicht Teil des Auftrags | offen |

## Was geändert wurde und warum

**G1, getrennter Stand statt Rückrechnen.** ChatGPT schlug vor, die Reihenfolge zu erhalten oder einheitlich zu sortieren. Beides hätte Änderungen von Hand während eines verdeckten Zugs nicht gelöst. Bevor ein Zug endet, hält `freeze()` die Zustände der Figur je Seite als Kopie fest (`pages[Seite].h.list`). Spieler und Statussymbole lesen nur diese Kopie. Änderungen von Hand gehen über `changeEffects()` und treffen beide Fassungen. Das Zurückgehen stellt die gemerkte Liste wieder her (`undo[].was`), statt sie zu errechnen.

Dabei zusätzlich gefunden und behoben:

- Ging die SL auf einen verdeckten Gegner **zurück**, bekam die sichtbare Figur ihre alten Aktions-Haken wieder. Ihr Spieler sah das.
- Hin und zurück über einen Verdeckten startete die Uhr der Spieler neu, ebenso das Entfernen eines Verdeckten aus der Reihenfolge.
- Ein bestehender Test (`tests/mod.test.js`, Zurückgehen) hatte die vertauschte Reihenfolge als Sollwert. Er prüft jetzt die ursprüngliche.

**G2, Nachliefern statt Wiederholen.** Jede nicht zugestellte technische Nachricht merkt den Spieler vor (`hold`). Vorgemerkte werden bei jedem Durchlauf geprüft, auch wenn sich an der Leiste nichts ändert. Danach kommen Schlüssel für alle wartenden Tabs, Leiste und ganzes Journal, nie die alten Einzelnachrichten.

- **Abweichung:** Während der Pause nimmt die Mod vom betroffenen Spieler keine Journal-Texte, Sperren oder Beute an. Gespeichert ohne Bestätigung hieße, dass er denselben Text danach noch einmal schickt. Der Entwurf bleibt im Browser stehen.
- War ein Spieler kurz offline, ohne die Seite neu zu laden, fehlten ihm bisher die Journal-Änderungen aus dieser Zeit. Auch das wird nachgeliefert.

**G3, Generation je Bogen.** Jede Änderung zählt `foeGen` hoch. Gelesenes gilt nur bei gleicher Zahl davor und danach, sonst wird bis zu dreimal neu gelesen und dann abgelehnt. Unmittelbar vor dem Wurf prüft `rollFoe` Rolle, Token, Generation und `rev`, danach wird nicht mehr gewartet. Der alte Vergleich über die Uhrzeit ist weg.

**H1.** Nur `fxSee[Token] === true` gibt frei. `foeSecret` steuert nur noch Verletzungen und verbrauchte Reaktion und heißt in den Einstellungen auch so. Vorhandene Freigaben bleiben. **Folge der Umstellung:** Wer `foeSecret` ausgeschaltet hatte, dessen NSC-Zustände sind jetzt verborgen, bis er sie freigibt. Das ist die sichere Richtung.

**H2.** Aufforderung, Browser-Abfrage, Wurfbefehl und Ergebnis prüfen alle `fxOpen`. Die SL bekommt geheime Würfe selbst angeboten. Ein Spieler, der eine alte Nummer kennt, bekommt dieselbe Antwort wie bei einer, die es nicht gibt. Wird die Freigabe während des Lesens widerrufen, verfällt der Wurf und bleibt für die SL offen. Todesrettung, Verletzungsgrad und Reaktion sind unverändert, dafür gibt es keinen Auftrag.

**H3.** Belegt sind zwei Felder:

| Bogen | Feld | Quelle |
|---|---|---|
| 2024 | `appState`: `npc` oder `sheet` | ScriptCards-Referenz („authoritative“) und das Skript „5E 2024 NPC Kit“ in `roll20-api-scripts`, das es genauso liest und schreibt |
| 2014 | `npc`: `1` oder `0` | bisheriger Stand, dazu der Vorgabewert über `getAttrByName` |

Fehlt beim Bogen 2014 beides, gelten ausgefüllte Felder `class`, `race` oder `level` als Hinweis auf eine Spielerfigur. Das ist **nicht** belegt, sondern eine Annahme. Alles andere, auch Widersprüche und Tokens ohne Bogen, bleibt verborgen. Die SL bekommt dann einmal je Figur einen Hinweis mit zwei Knöpfen zum Festlegen. `npc.challengeRating` allein zählt bewusst nicht als Beleg.

**F7.** Nicht nur `flat` war betroffen: Unbekannte Übungsstufen, unbekannte Schadensattribute und Zuschläge als Ausdruck (`_bonus: "@{hp_max}"`, laut Referenz erlaubt) wurden ebenfalls zu 0. Jetzt erscheinen sie als Strich oder `+?` und lassen sich nicht würfeln. Ein ganz fehlender Zuschlag gilt weiter als „kein Zuschlag“.

**F8.** Der nächste fällige Versuch wird jetzt eigens geweckt: nach 10 Sekunden ohne Antwort, nach 30 Sekunden bei „nicht lesbar“, nach 3 Sekunden ohne Chat. Höchstens drei Versuche je Bogen.

**V2.** Höchstens vier `getSheetItem`-Abfragen über alle Bögen zusammen, Würfe der Spieler zuerst. Antwortet ein Bogen 4 Sekunden nicht, wird er 10 Sekunden übergangen, damit nicht jeder weitere Wert wieder wartet.

## Offen

- **F5:** Der Inhalt technischer Nachrichten ist durch den Schlüssel gesichert, nicht durch die Herkunft. Ausgeblendet wird Fremdes nur, wenn die ganze Nachricht technisch ist. Eine echte Herkunftsprüfung bräuchte ein verlässliches Merkmal im Roll20-Chat. Keine mir bekannte Quelle belegt eines, und eine falsche Annahme würde das Interface ganz lahmlegen. Klärung nur mit einer echten Chatnachricht aus Roll20.
- **G3, Rest:** Ändert Roll20 einen berechneten Wert, ohne ein Ereignis auszulösen, kann er bis zu 15 Sekunden alt sein. Ob das vorkommt, zeigt nur das echte Spiel.
- **Bogen 2024:** Trägt ein Grundwert seinen Bonus über `valueFormula.ability`, wird nur `flatValue` gelesen. Das Format ist nicht dokumentiert.
- **V1, V3:** unverändert.

## Tests

| Prüfung | Ergebnis |
|---|---|
| `npm test`, 31.12.2026, **nur Nachbildung** | Exit 0, Jumpgate und alter Tisch |
| Rechte und Sicherheit | 53 Prüfungen je Tischart, 13 davon neu |
| Neue 13 gegen die Mod aus `e6adb2f` | alle 13 schlagen in beiden Tischarten an |
| Neue F8-Prüfung gegen Browser-Skript 9.2 | schlägt an |
| Mod im Leerlauf | 0,67 bis 0,88 ms je Sekunde |
| Browser im Leerlauf, mit Testseite | 160 ms je Sekunde |
| **Echtes Roll20, echte Bögen** | **nicht geprüft** |
