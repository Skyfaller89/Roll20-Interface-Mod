# Datenumzug: echte Spieldaten in einer Kopie prüfen

Stand: 31.12.2026 · Werkzeug vom Projektleiter beauftragt (T18) · nur in der Nachbildung geprüft

Der Test beantwortet eine Frage: Überstehen Journal, Beute, Kalender, Zustände und Marker der echten Kampagne den Wechsel von Mod 7.0 auf 8.5?

## Vorher lesen

- Am **PC** machen, **nach** dem Spielabend, wenn alle Spieler offline sind. Jedes Speichern eines Mod-Skripts startet die Mods neu.
- Im Original wird **nur gelesen**. Eingespielt wird ausschließlich in der Kopie.
- Die Dateien enthalten dein **SL-Journal**. Nicht an Spieler geben, nicht in einen Chat oder zu GitHub laden, auch nicht zu Claude oder ChatGPT.
- Diese Kopie nur für dich, **ohne Mitspieler**. Für den Praxistest T7 eine eigene Kopie nehmen.

## Teil 1 · Sichern, im Original

1. Mod-Skripte öffnen, neues Skript anlegen, `Datenumzug.js` einfügen, speichern. Interface Update bleibt eingeschaltet.
2. Im Chat `!umzug pruefen` eingeben. Die Zahlen sollten zu eurem Spiel passen.
3. `!umzug sichern` eingeben. Die Sicherung steht jetzt in der Mod-Konsole auf der Seite der Mod-Skripte.
4. Alles aus der Konsole kopieren, `Umzug-Helfer.html` mit Doppelklick öffnen, einfügen, „Übernehmen“. Fehlt etwas, nennt der Helfer den Befehl zum Nachholen.
5. Wird das Feld grün, **beide Dateien speichern**.
6. Das Skript „Datenumzug“ im Original wieder löschen.

## Teil 2 · Einspielen und wechseln, in der Kopie

1. Das Spiel kopieren und eindeutig benennen, zum Beispiel „UMZUG Testkopie“.
2. In der **Kopie** ein Handout mit genau diesem Namen anlegen: `UMZUG TESTKOPIE`. Ohne dieses Handout schreibt das Werkzeug nichts. **Im Original nie anlegen.**
3. In der Kopie Interface Update ausschalten, falls es mitkopiert wurde. Dann ein neues Skript mit dem Inhalt von `Einspielen-….js` anlegen.
4. `!umzug vorschau` eingeben. Es zeigt, was gesichert ist und ob alle Figuren, Seiten und Spieler gefunden wurden. Ganz unten steht der Befehl zum Einspielen.
5. Diesen Befehl eingeben und eine halbe Minute warten.
6. Mod **7.0** einschalten, dann `!umzug vergleich`. Alles soll ✓ sein.
7. Mod 7.0 durch **8.5** ersetzen (`InterfaceUpdate.js`), dann wieder `!umzug vergleich`. **Das ist das eigentliche Ergebnis.**
8. Mit Browser-Skript 9.6 kurz ansehen: Journal, Beute, Kalender, Marker. Wenn möglich mit einem zweiten Konto prüfen, dass Spieler nichts Geheimes sehen.

## Teil 3 · Rückweg üben, in der Kopie

1. Interface Update ausschalten.
2. Den Befehl aus der Vorschau noch einmal eingeben, eine halbe Minute warten.
3. Mod 7.0 einschalten, `!umzug vergleich`. Alles soll wieder ✓ sein.

## Was du mir schickst

Nur die Ausgabe von `!umzug vergleich` nach Schritt 6, 7 und nach Teil 3, dazu die Vorschau, falls dort etwas offen ist. Der Vergleich enthält nur Zahlen, keine Inhalte. In der Vorschau können Namen von Figuren stehen.

**Abbrechen und melden**, wenn etwas fehlt oder verändert ist, das du nicht selbst geändert hast.

## Wenn etwas nicht passt

| Meldung | Bedeutung |
|---|---|
| „mehrere passen“ | Es gibt mehrere gleiche Tokens. Das Werkzeug rät nicht. Mit `trotzdem` am Ende wird ohne diese Verweise eingespielt |
| „nicht gefunden“ | Figur, Seite oder Spieler fehlt in der Kopie. Oft harmlos, zum Beispiel bei Spielern, die der Kopie nicht beigetreten sind |
| Ein Marker liegt doppelt auf der Karte | Er wurde mitkopiert und gehört zu keiner Mod mehr. In der Kopie von Hand löschen |

## Danach

Ist alles ✓, ist das Kriterium „Umzug der echten Spieldaten“ erfüllt. Die echte Kampagne wird erst nach deiner Freigabe umgestellt, mit einer frischen Sicherung direkt davor. Das Einspielen ins Original ist mit diesem Werkzeug bewusst nicht vorgesehen und muss vorher besprochen werden.

## Für die KI-Systeme

- `werkzeuge/Datenumzug.js` ist eigenständig, kein Teil von Interface Update. `Umzug-Helfer.html` entsteht mit `node werkzeuge/bauen.js` und enthält das Skript.
- Gesichert wird `state.IniLeiste` ohne `clients` und `keys`. `objs` des Originals wird beim Einspielen weggelassen, weil `clear()` diese Objekte sonst löscht.
- Verweise: gleiche Kennung = gleiches Objekt. Sonst nur bei genau einem Treffer in allen Merkmalen.
- Tests: `npm run test:umzug`. Mit `ALT=/pfad/zur/7.0.js node tests/umzug.test.js` beginnt der Umzug bei der echten 7.0. So ausgeführt am 31.12.2026, beide Tischarten bestanden.
- Unbekannt: ob Roll20 beim Kopieren Kennungen und `state` behält, wie viele Zeilen die Mod-Konsole zeigt und wie groß ein Skript sein darf.
