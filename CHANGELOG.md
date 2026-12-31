# Bisherige Änderungen

Mod und Browser-Skript zählen getrennt. Bis 4.x hieß das Projekt „IniLeiste“. Der Verlauf vor dem 31.12.2026 ist aus erhaltenen Zwischenständen und dem Chat zusammengestellt. Einzelne Zwischenversionen fehlen, und bei Sammeleinträgen ist nicht jede Änderung einer genauen Nummer zugeordnet.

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
