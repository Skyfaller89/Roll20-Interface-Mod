# Bewertung von Claude zu GEGENPRUEFUNG_CHATGPT.md

Stand: 31.12.2026 · Zweig `entwicklung/mod-7.1-browser-8.1` · Basis `c216bde` · Ergebnis: Mod 8.1, Browser-Skript 9.1, **nicht freigegeben**

`GEGENPRUEFUNG_CHATGPT.md` liegt unverändert im Repository. Der beigelegte Patch ließ sich nicht anwenden (`git apply --check` scheitert bei `src/InterfaceUpdate.js:1122`). P1 bis P4 sind deshalb von Hand und teils anders eingebaut.

Alle 13 Befunde treffen im Kern zu. Zwölf neue Prüfungen je Tischart decken sie in der Mod ab. Gegen `c216bde` schlagen alle zwölf an, mit 8.1 bestehen sie. F5, F8 und F12 prüfen die Oberflächentests.

## Ergebnis je Befund

| Nr. | Urteil | Stand in 8.1 / 9.1 |
|---|---|---|
| F1 | bestätigt, reichte weiter als beschrieben | behoben. Neues Feld `pages`: je Seite Figur, Runde und Uhr. Gilt auch für Ansagen, Marker auf der Karte, Kameraschwenk und Todesrettung |
| F2 | bestätigt | behoben über `reportVisible`. Geprüft werden nur Spieler, die gerade da sind, denn die Meldung wird nicht gespeichert |
| F3 | bestätigt | behoben wie in P2 |
| F4 | bestätigt, ich ziehe meinen Widerspruch zurück | behoben: Zustellung hält an, siehe unten |
| F5 | teilweise | Fremdes wird nur noch ausgeblendet, wenn die ganze Nachricht technisch ist. Eine Herkunftsprüfung gibt es weiterhin nicht |
| F6 | bestätigt | behoben, Überschrift „Weitere Zauber“ |
| F7 | bestätigt | behoben: `null` statt 10/+0, Strich und gesperrter Knopf. Leerer oder unlesbarer Bogen meldet „nicht lesbar“ |
| F8 | bestätigt | behoben wie in P4, dazu höchstens drei Versuche und ein Hinweis, wenn keine Antwort kommt |
| F9 | bestätigt | behoben: Die Figur am Zug wird übertragen (`who[].a`). Bei mehreren ist das Wurfziel umrandet und lässt sich anklicken |
| F10 | bestätigt | behoben über eine Prüfsumme des Bogens statt über Zeilenkennungen, siehe unten |
| F11 | richtig beobachtet, kein Fehler | unverändert, Entscheidung des Nutzers, siehe unten |
| F12 | bestätigt | behoben |
| F13 | bestätigt | behoben: Rolle und Bogen des Tokens werden nach dem Lesen noch einmal geprüft, der Browser vergisst die Bögen |
| V1 | bestätigt | offen, siehe unten |
| V2 | bestätigt | höchstens vier Bögen gleichzeitig, doppelte Anfragen teilen sich eine Abfrage. Last im echten Roll20 ungemessen |
| V3 | Vorschlag | „Trifft“ heißt jetzt „Angriff“. Auswahl für Vorteil und Nachteil nicht gebaut, dafür fehlt ein Auftrag |

## Zusätzlich gefunden

- **Ablaufende Zustände verrieten verdeckte Züge.** War nach einer Figur ein Verdeckter dran, zählten ihre Zustände sofort herunter, obwohl sie noch als aktiv markiert war. Jetzt zählt es für die Spieler erst beim nächsten sichtbaren Zug, in der Leiste und am Token.
- **Runde von Hand ändern:** Ist gerade ein Verdeckter am Rundenanfang dran, sehen die Spieler bis zum nächsten sichtbaren Zug eine Runde weniger. Sonst wäre der verdeckte Zug erkennbar.

## Entscheidungen und Abweichungen

- **F4:** Mein Einwand war, dass Spieler sonst ihre Leiste verlieren. Seit der Trennung nach Seiten enthalten die Pakete aber Dinge, die andere Spieler nicht sehen dürfen. Verwechselbar ist ein Name nur, wenn gerade ein anderer Spieler so heißt oder eine Figur steuert, die so heißt. Dann bekommt dieser Spieler nichts, die SL erfährt den Grund, und im Chat steht ein kurzer Hinweis. Nach dem Umbenennen kommen Schlüssel, Leiste und Journal von selbst neu. Der Nutzer hat dazu nicht ausdrücklich geantwortet, gewählt ist die sichere Variante.
- **F10:** Eine Zeilenkennung fände den richtigen Angriff, würde aber mit einem inzwischen geänderten Bonus würfeln. Die Prüfsumme deckt beides ab. Weicht sie ab, wird nicht gewürfelt, sondern neu geladen.
- **F11:** Wer eine Figur steuert, gilt weiter als Verbündeter. Er kann ihren Bogen ohnehin öffnen. Für Begleiter ist das erwünscht. Einen Gegner, den ein Spieler steuert, erkennt die Mod nicht von selbst.
- **Eigene Einträge der Zugreihenfolge** (etwa ein Rundenzähler) sind für alle sichtbar. Geheimes gehört nicht hinein.

## Offen

- **V1:** Nebel, Sichtlinien und dynamisches Licht werden nicht berücksichtigt. „Verdeckt“ heißt: SL-Ebene oder eine Seite, auf der der Spieler nicht ist.
- **Bogen 2024:** Fertige Werte für Proben, Rettungswürfe und Fertigkeiten werden nicht abgefragt, weil die Feldnamen nur aus ScriptCards bekannt sind. Persönliche Boni können deshalb fehlen. Zauberangriffe ohne fertigen Wert sind gesperrt. Zauber ohne Angriff fehlen in der Übersicht.
- **Echte Bögen** und echtes Roll20 sind weiterhin nicht geprüft.

## Tests

`CHROME=… npm test` am 31.12.2026: Exit 0. 39 Prüfungen je Tischart. Mod im Leerlauf 0,68 ms je Sekunde, Browser 126 bis 171 ms je Sekunde mit Testseite. Nur Nachbildung.

## Nachtrag: Entscheidungen des Nutzers vom 31.12.2026

- **F4:** bestätigt. Die Leiste darf bei gleichen Namen pausieren.
- **F11:** Zustände von NSC sieht nur die SL, bis sie das Token freigibt, auch wenn ein Spieler den NSC steuert. Umgesetzt in Mod 8.2 / Browser-Skript 9.2. Begleiter mit NSC-Bogen müssen damit einmal freigegeben oder als Spielerfigur festgelegt werden.
- **V1:** bleibt vorerst so. Nebel und Sichtlinien zählen nicht als verdeckt.
