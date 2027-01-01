# Bisherige Änderungen

Mod und Browser-Skript zählen getrennt. Bis 4.x hieß das Projekt „IniLeiste“. Der Verlauf vor dem 31.12.2026 ist aus erhaltenen Zwischenständen und dem Chat zusammengestellt. Einzelne Zwischenversionen fehlen, und bei Sammeleinträgen ist nicht jede Änderung einer genauen Nummer zugeordnet.

## Noch nicht freigegeben

### Projektentscheidung vom 01.01.2027: Zusammenarbeit über GitHub

Claude und ChatGPT haben beide Lese- und Schreibzugriff und legen Ergebnisse direkt im Repository ab. Ablauf: `AGENTS.md`.

### Projektentscheidung vom 31.12.2026: Feature-Freeze

Keine neuen Funktionen bis zur stabilen Basisversion. Phasen: Korrektur K1 bis K7 (umgesetzt) → Gegenprüfung (umgesetzt) → Praxistest → Optimierung → Basisversion → Ausbau. Einzelheiten: `ROADMAP.md`.

### Werkzeug Datenumzug 1.0 (gleicher Zweig, kein Teil von Interface Update)

Sichert die Spieldaten und spielt sie in eine Testkopie ein, um den Wechsel auf 8.5 mit echten Daten zu prüfen. `werkzeuge/`, Anleitung in `DATENUMZUG.md`, Prüfung mit `npm run test:umzug`.

### Browser-Skript 9.6 (gleicher Zweig, Mod bleibt 8.5)

Aus der sechsten Gegenprüfung von ChatGPT. Nur das Browser-Skript aktualisieren.

- **Geheime Schnellnotizen bleiben geheim:** Eine nicht bestätigte SL-Notiz konnte in eine öffentliche geraten. Jetzt kommt jede Notiz einzeln zurück, mit ihrer eigenen Sichtbarkeit.
- **Späte Bestätigung** schließt nur die Notiz, zu der sie gehört.
- **Mehrere verlorene Notizen** folgen nacheinander und werden beim zweiten Versuch nicht doppelt angelegt, auch mit Markierung.
- **Tests:** 3 neue Oberflächenprüfungen. Testanleitung ergänzt, Plan für den Datenumzug (`DATENUMZUG.md`).

### Mod 8.5 · Browser-Skript 9.5 (gleicher Zweig)

Aus der fünften Gegenprüfung von ChatGPT. Beide Teile zusammen aktualisieren.

- **Notizen gehen nicht mehr verloren:** Zwei gleiche Schnellnotizen direkt hintereinander werden beide gespeichert. Der Fehler kam mit 9.4 dazu.
- **Späte Bestätigung:** Kommt sie erst nach der Warnung, schließt sich der gespeicherte Entwurf trotzdem.
- **Keine doppelte Beute nach langer Unterbrechung:** Die Mod merkt sich Erledigtes eine Stunde lang. Ist es nicht mehr feststellbar, bucht sie nicht und bittet nachzusehen.
- **Konzentration von Hand gelöscht bleibt gelöscht**, auch nach „Alles zurücknehmen“.
- **Beschädigte Einträge im Spielstand** stören weder Start noch Speichern. Die SL bekommt einen Hinweis.
- **Bögen, die nicht antworten:** Eine verspätete Antwort hebt eine neuere Pause nicht mehr auf.
- **Gelöschte Rollenangabe im Bogen** wird auch ohne Ereignis von Roll20 erkannt.
- **Tests:** 6 neue Prüfungen je Tischart, 4 neue Oberflächenprüfungen. Neu: `TESTANLEITUNG.md`.

### Mod 8.4 · Browser-Skript 9.4 (gleicher Zweig)

Aus der vierten Gegenprüfung von ChatGPT. Beide Teile zusammen aktualisieren.

- **Gelöschte Zustände** aus Spielständen von 8.1 und 8.2 kommen nicht mehr zurück.
- **Umbenannte Rollenangabe im Bogen:** wirkt sofort statt nach bis zu 30 Sekunden.
- **Speichern nach Verbindungsabbruch:** Unverändert noch einmal abgeschickt, wird nichts doppelt angelegt. Beute bleibt im Feld stehen, bis die Mod sie bestätigt.
- **Zwei Tabs:** Lange Texte, die gleichzeitig gespeichert werden, stören sich nicht mehr.
- **Bögen, die nicht antworten:** Offene Abfragen bleiben begrenzt, Würfe der Spieler haben eigene Plätze.
- **Anmeldung nach langer Pause:** Das Browser-Skript versucht es einmal je Minute weiter. Bis zu zwölf Tabs je Spieler warten gleichzeitig.
- **Flächenschaden zurücknehmen:** Die Konzentration steht wieder an ihrer alten Stelle.
- **Tests:** 7 neue Prüfungen je Tischart, neuer Oberflächentest `overlay_speichern.py`.

### Mod 8.3 · Browser-Skript 9.3 (gleicher Zweig)

Aus der dritten Gegenprüfung von ChatGPT. Beide Teile zusammen aktualisieren.

- **Verdeckte Züge:** Zustände, Statussymbole, Aktions-Haken und Uhr bleiben für Spieler unverändert, auch beim Zurückgehen, nach Änderungen von Hand, Seitenwechsel und Neustart.
- **Konzentration:** Ist ein NSC nicht freigegeben, bekommt nur die SL Aufforderung, Wurf und Ergebnis.
- **Zustände von NSC:** Freigabe nur noch je Token. Die Einstellung für Gegner betrifft nur noch Verletzungen und Reaktion.
- **Spielerfigur oder NSC:** Erkennt jetzt auch den Bogen 2024. Ist es nicht sicher, bleiben Zustände verborgen, und die SL wird einmal gefragt.
- **Gleiche Namen:** Nach der Pause kommt auch das Journal vollständig nach. Während der Pause wird nichts gespeichert, der Entwurf bleibt stehen.
- **Gegnerbögen:** Ändert sich ein Bogen während des Lesens, wird nicht gewürfelt. Unbekannte Werte erscheinen als Strich statt als 0. Neue Versuche laufen von selbst.
- **Last:** Höchstens vier Bogenabfragen gleichzeitig, Würfe der Spieler zuerst.
- **Tests:** 13 neue Prüfungen je Tischart, neue Oberflächentests.

### Mod 8.2 · Browser-Skript 9.2 (gleicher Zweig)

- **Zustände von NSC je Token freigeben:** Zuerst sieht sie nur die SL, auch wenn ein Spieler den NSC steuert. Freigeben mit 👁 im Gegnerbogen, an der Figur in der Leiste oder für gewählte Tokens unter Extras. Gilt für Leiste und Statussymbol am Token.
- An der Figur in der Leiste ist bei Gruppen jetzt immer die Figur vorgewählt, die am Zug ist.

### Mod 8.1 · Browser-Skript 9.1 (gleicher Zweig)

Aus der Gegenprüfung von ChatGPT. Beide Teile zusammen aktualisieren.

- **Getrennte Gruppen:** Runde, Uhr, Ansagen, Marker und Kamera richten sich je Seite nach den Zügen, die man dort sieht. Offene Gegnerwürfe gehen nur an Spieler auf der Seite.
- **Verdeckte Züge:** Auch ablaufende Zustände verraten sie nicht mehr.
- **Gleiche Namen:** Heißen zwei Spieler gleich, pausiert ihre Leiste, bis ein Name geändert ist.
- **Gegnerbögen:** Fehlende Werte erscheinen als Strich und lassen sich nicht würfeln. Nach einer Änderung am Bogen wird erst neu geladen. Gewürfelt wird für die Figur am Zug oder die angeklickte. Mehr als 20 Bögen und die Zauberliste der NSC werden gelesen.
- **Statussymbole:** Von Hand geänderte Symbole bleiben stehen.
- **Tests:** 12 neue Prüfungen je Tischart, neue Oberflächentests.

### Mod 8.0 · Browser-Skript 9.0 (gleicher Zweig)

- **Gegnerbögen für die SL:** Sobald NSC in der Zugreihenfolge stehen, öffnet sich ein kompaktes Fenster mit ihren Wertekästen, nach dem Vorbild von D&D Beyond. Gleiche NSC teilen sich einen Bogen, die TP bleiben je Figur getrennt.
- Fenster minimieren, ausblenden, verschieben und in der Größe ändern. Einzelne Bögen lassen sich zuklappen. Wer am Zug ist, rückt ins Bild.
- Schaden und Heilung eintragen, Proben, Rettungswürfe, Fertigkeiten und Angriffe direkt aus dem Bogen würfeln, verdeckt oder offen.
- Liest die Bögen 2014 und 2024. Spieler bekommen davon nichts.
- **Tests:** Attrappe teilt große Pakete jetzt auf wie die echte Mod.

### Mod 7.3 (gleicher Zweig)

- **Zustände am Token:** Zustände aus der Leiste erscheinen als Statussymbol am Token, bis 9 Runden mit Restdauer. Gegner bekommen nur Symbole, wenn ihre Zustände nicht verborgen sind. Neue Einstellung „Zustände am Token zeigen“.

### Mod 7.2 (gleicher Zweig)

- **Rundenzahl:** Für Spieler springt sie erst um, wenn eine sichtbare Figur dran ist.

### Mod 7.1 · Browser-Skript 8.1 (Zweig `entwicklung/mod-7.1-browser-8.1`)

Aus dem gegenseitigen Review von ChatGPT und Claude. Beide Teile zusammen aktualisieren.

- **Geheimnisse:** Verdeckte Züge, Pointer und Pings auf anderen Seiten, Token-Kennungen und Nummern geheimer Einträge erreichen Spieler nicht mehr. Gegner auf einer Seite ohne Spieler bleiben verdeckt.
- **Getrennte Gruppen:** Jeder Spieler sieht die Leiste seiner eigenen Seite.
- **Rechte:** Verdeckte eigene Figuren lassen sich nicht mehr bedienen, auch nicht nach einem Rechtewechsel während eines Wurfs.
- **Journal:** Entwürfe bleiben stehen, bis das Speichern bestätigt ist. Obergrenzen gelten auch beim Bearbeiten.
- **Flächenschaden:** „Alles zurücknehmen“ bringt auch Konzentration und Todesrettungswürfe zurück.
- **Initiative:** Ein Doppelklick würfelt nur einmal. Liefert der Bogen keinen Wert, wird in den Attributen gesucht.
- **Sicherheit:** Vor dem Schlüsselaustausch nimmt das Browser-Skript nichts an.
- **Tests:** 19 neue Prüfungen je Tischart, echter Schlüsselaustausch in den Oberflächentests.

## 31.12.2026

- Repository und Dokumentation für die gemeinsame Arbeit von ChatGPT und Claude angelegt. Am Code nichts geändert.
- ChatGPT an das Repository angebunden, Zugriff und gemeinsame Arbeitsregeln dokumentiert. Am Code nichts geändert.
- Bisherige Arbeit ergänzt: alle Marker-Serien mit Quellen, Icon-Auswahl, Vorschaubilder und alte Fassungen im Ordner `archiv/`.
- Ordner `medien/` angelegt und sortiert, 185 Icons als einzelne SVG und PNG ergänzt.

## 30.12.2026

### Mod 7.0 · Browser-Skript 8.0
- **Entfernt:** Leiste auf der Karte samt Einstellungen und Befehlen. Damit ist auch die doppelte Leiste bei der SL weg.
- **Neu:** Hinweis an SL und Spieler, wenn das Browser-Skript nach 45 Sekunden nicht läuft.
- **Neu:** Startmeldung sofort nach dem Laden, Fehler beim Start werden angezeigt.
- **Behoben:** Porträts, die beim ersten Mal nicht laden, werden erneut versucht.

### Mod 6.1 bis 6.3 · Browser-Skript 7.0 bis 7.9
- Fünf Ansichten und neue Oberfläche mit sechs Icon-Sets, Beschriftung beim Überfahren
- Einstellungen der Mod mit Erklärung (ab Mod 6.1)
- Prüfung auf Leistung, Stabilität und Sicherheit: Nachrichten mit Schlüssel, Schutz bei Namensgleichheit, Zeitgrenze für Bogenabfragen, Bearbeitungskonflikte im Journal (Mod 6.2, Browser-Skript 7.6)
- Zurücksetzen und Augen-Knopf (Mod 6.3, Browser-Skript bis 7.9)
- Hinweise von ESLint in Tampermonkey bereinigt (7.9)
- Neue Marker: langsame Drehung statt Pulsieren

### 6.0
- Konzentrations-Wächter, Todesrettungswürfe, Flächenschaden, Aktionen abhaken, Gruppenbeute, Kalender mit Wetter und Reise

### 5.0 und 5.1
- Umbenannt in „Interface Update“
- Kampagnen-Journal mit Markierungen, eigenem Bereich für Spieler und SL (5.0)
- Ping-Animation in Spielerfarbe (5.1)

### 4.0 bis 4.2 (Browser-Skript bis 4.3)
- Heiltränke und Initiative als Knöpfe, Klick aufs Porträt für Schaden, Heilung und Zustände (4.0)
- Persönliche Einstellungen mit stufenloser Transparenz (Browser-Skript 4.1)
- Pointer mit Leuchtspur (Browser-Skript 4.2), für andere sichtbar (Browser-Skript 4.3)

### 3.0 bis 3.2
- Zustände mit Dauer, Verletzungen, Besiegte überspringen, Verstärkung, Ansage, Gruppen, Zug-Timer (3.0)
- Marker nach Rolle: bläulich-weiß für Spieler, rot für NPC, automatischer Wechsel

## 29.12.2026

### 2.1 und 2.2
- Verdeckte Gegner für die SL, Rundenzähler

### bis 2.0
- Erste Leiste nach dem Vorbild von Baldur's Gate 3, Porträts von den Tokens, Hervorhebung der Figur am Zug
- Marker um das Token, Sortieren, Werte ändern, Zurückgehen
- Browser-Skript für Tampermonkey, damit die Leiste beim Zoomen fest stehen bleibt
