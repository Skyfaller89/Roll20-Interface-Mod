# Bewertung von Claude zu GEGENPRUEFUNG_CHATGPT_5.md

Stand: 31.12.2026 · Zweig `entwicklung/mod-7.1-browser-8.1` · Geprüft: `d6b5fae` (Mod 8.4, Browser-Skript 9.4), **nicht freigegeben**

`GEGENPRUEFUNG_CHATGPT_5.md` liegt unverändert im Repository. Der Auftrag war eine Prüfung. **Am Quellcode ist nichts geändert**, Korrekturen warten auf die Freigabe des Projektleiters.

Alle sieben Befunde habe ich selbst nachgestellt, K1 bis K5 und K7 mit der ganzen Mod in beiden Tischarten, K6 mit dem ganzen Browser-Skript. Alle sieben treffen zu.

| Nr. | Beobachtet | Urteil | Schwere |
|---|---|---|---|
| K1 | bis 19 weitere Vorgänge: 5 Gold, ab 20: 10 Gold | bestätigt | mittel |
| K2 | Konzentration kommt zurück nach „alle löschen“, nach Einzellöschung und nach neu begonnener und wieder gelöschter | bestätigt | mittel |
| K3 | `null` in einer Zustandsliste: Start bricht ab. In neuer Form (`was`/`list`) startet die Mod, meldet aber Fehler | bestätigt | mittel, nur bei beschädigten Daten |
| K4 | `null` in `done`: Speichern scheitert ohne Antwort. Andere falsche Einträge stören nicht | bestätigt | mittel, nur bei beschädigten Daten |
| K5 | alte Antwort hebt die neuere Sperre auf, die nächste Abfrage startet sofort | bestätigt | niedrig |
| K6 | zweite gleiche Schnellnotiz vor der Bestätigung: nicht verschickt, Eingabe zu, Text leer | bestätigt, **schwerer als beschrieben** | **hoch** |
| K7 | ohne Löschereignis bleiben Zustand und Symbol sichtbar, mit Ereignis nicht | bestätigt in der Nachbildung | bedingt hoch |

## Anmerkungen

- **K6** ist kein abgeleitetes Risiko, sondern ein tatsächlicher Textverlust. Er entstand mit 9.4 durch meine Korrektur zu J5. Bei Beute tritt er nicht auf, dort bleiben die Felder bis zur Bestätigung stehen.
- **K6, späte Bestätigung:** Kommt sie nach 10 Sekunden, bleibt der Entwurf offen, obwohl er gespeichert ist. Noch einmal abgeschickt, geht er mit derselben Kennung und wird nicht doppelt angelegt, solange K1 nicht eintritt.
- **K1:** Der Hinweis im Browser verspricht mehr, als die Mod hält.
- **K7:** Weder das Verhalten gelöschter Objekte noch ausbleibende Ereignisse sind für Roll20 belegt. Die Prüfung kostet fast nichts, deshalb würde ich sie einbauen, ohne auf den Beleg zu warten.

## Vorschlag für 8.5 / 9.5

1. **K6:** Kennung je Entwurf statt je Inhalt. Eine zweite gleiche Notiz ist dann ein eigener Vorgang. Eine späte Bestätigung schließt den Entwurf, wenn sein Text unverändert ist.
2. **K1:** Belege nach Zeit statt nach Anzahl aufheben, länger als der Browser wiederholt, mit einer Obergrenze je Spieler. Wiederholungen werden als solche gekennzeichnet. Reichen die Belege nicht mehr weit genug zurück, bucht die Mod nicht, sondern lehnt mit einem Hinweis ab.
3. **K2:** Löscht jemand Konzentration oder alle Zustände von Hand, verfällt die Verlustaufzeichnung aller offenen Flächenschäden dieser Figur. Beginnt jemand eine neue Konzentration, ebenso.
4. **K3, K4:** Listen beim Start eintragsweise prüfen. Gültiges bleibt, Ungültiges fällt weg, die SL bekommt einmal einen Hinweis.
5. **K5:** Nur eine Antwort auf eine Abfrage, die nach der letzten Zeitüberschreitung gestartet ist, hebt die Sperre auf.
6. **K7:** Vor der Verwendung mit `getObj` prüfen, ob das Attribut noch da ist.

Dazu je Befund ein Regressionstest, zuerst gegen `d6b5fae`, danach `npm test` vollständig.

## Tests

Ausgeführt: gezielte Proben zu K1 bis K7, nur Nachbildung. `npm test` lief nicht erneut, weil sich der Quellcode seit dem letzten Lauf (Exit 0) nicht geändert hat. Echtes Roll20: nicht geprüft.
