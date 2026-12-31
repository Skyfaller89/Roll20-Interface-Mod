# Fahrplan und geplante Funktionen

Stand: 31.12.2026 · Grundlage: Auftrag „Stabilisierung und Feature-Freeze“ des Projektleiters

> Erst stabilisieren, dann in der Praxis testen, anschließend optimieren und schließlich erweitern. Qualität vor Funktionsumfang.

## Phasen

| Phase | Inhalt | Status |
|---|---|---|
| 1 | K1 bis K7 beheben (Mod 8.5, Browser-Skript 9.5) | **erledigt**, von ChatGPT bestätigt |
| 2 | Qualitätssicherung und Gegenprüfung durch ChatGPT | **umgesetzt**: Gegenprüfung 6 liegt vor, L1 bis L3 behoben (Browser-Skript 9.6), L4 zurückgestellt. Keine weitere breite Prüfrunde ohne Anlass |
| 3 | Praxistest im echten Roll20, in einer Kopie der Kampagne | **bereit** (`TESTANLEITUNG.md`), nicht begonnen. Datenumzug: Werkzeug fertig, Prüfung offen (`DATENUMZUG.md`) |
| 4 | Technische Optimierung nach Messwerten: Leerlauf (T5), Tests auf GitHub (T6), Speicher, Nachrichten, Bogenabfragen, Seitenzugriffe, Ladezeit | wartet auf Phase 3 |
| 5 | Stabile Basisversion, danach erst `main` | wartet auf Phase 4 und die Freigabe des Projektleiters |
| 6 | Funktionaler Ausbau, der Feature-Freeze endet | wartet auf Phase 5 |

Bis Phase 5 gilt der **Feature-Freeze** (`AGENTS.md`). Freigabekriterien stehen in `PROJECT.md`. Weitere Korrekturrunden in Phase 2 nur bei relevanten Sicherheitsproblemen, Datenverlust oder nachstellbaren Fehlern. Rein theoretische Sonderfälle halten den Praxistest nicht dauerhaft auf.

## Langfristige Funktionen (ab Phase 6)

**Stand:** *vorhanden* = in der Testfassung enthalten · *teilweise* = Teile davon enthalten · *geplant* = noch nichts gebaut. Alles Vorhandene ist nur in der Nachbildung geprüft, sofern `HANDOVER.md` nichts anderes sagt. Die Ausbaustufen sind Vorschläge, beauftragt wird jede einzeln.

| Nr. | Funktion | Stand heute | Baut auf | Ausbaustufen |
|---|---|---|---|---|
| 1 | Roll20 Data Bridge | teilweise: geflüsterte Nachrichten mit Schlüssel, Speichern mit Bestätigung | – | 1. Nachrichten einheitlich beschreiben · 2. gezielte Abfragen · 3. nur Änderungen senden |
| 2 | Charakterbogen-Adapter | teilweise: liest 2014 und 2024 für Gegnerbögen, Initiative und Rettungswürfe, Code noch verteilt | 1 | 1. Lesen an einer Stelle bündeln · 2. Spielerfiguren vollständig lesen · 3. geprüft zurückschreiben |
| 3 | Live-Synchronisation | teilweise: Leiste, Journal, Beute; Zustände nur von der Leiste zum Token | 1, 2 | 1. Bogenwerte live · 2. Zustände in beide Richtungen |
| 4 | Berechtigungsverwaltung | teilweise: Rechte werden in der Mod geprüft, Freigabe je NSC-Token, keine Übersicht | 1 | 1. Übersicht für die SL · 2. Rechte je Spieler |
| 5 | Neues Hauptinterface | teilweise: Ansicht „neu“ bedient die Roll20-Knöpfe | – | 1. Rückmeldungen aus dem Praxistest · 2. Platz für HUD und Fenster |
| 6 | Modulare Fenster | teilweise: Gegnerbögen lassen sich verschieben, minimieren und ausblenden | 5 | 1. ein gemeinsames Fenster für alle Bereiche · 2. Anordnung speichern |
| 7 | Anpassbare Themes | teilweise: sechs Icon-Sets und persönliche Einstellungen | 5 | 1. Farben an einer Stelle · 2. auswählbare Themes |
| 8 | Spieler- und GM-Ansichten | teilweise: getrennte Inhalte, fünf Ansichten | 4, 5 | 1. eigene Vorgaben je Rolle · 2. „Ansicht als Spieler“ für die SL |
| 9 | Charakter-HUD | geplant | 2, 3, 4, 6 | 1. TP, RK und Zustände · 2. Ressourcen · 3. Schnellzugriffe |
| 10 | Interaktives Inventar | geplant; Gruppenbeute gibt es, ohne Verbindung zum Bogen | 2, 3, 4 | 1. anzeigen · 2. Beute übernehmen · 3. ausrüsten und verbrauchen |
| 11 | Zauberbuch | geplant | 2, 13, 17 | 1. anzeigen und suchen · 2. Zauberplätze · 3. wirken |
| 12 | Fertigkeiten und Attribute | teilweise: Proben für NSC durch die SL | 2, 17 | 1. Anzeige für Spieler · 2. Proben mit einem Klick |
| 13 | Lebenspunkte und Ressourcen | teilweise: Schaden, Heilung, Heiltränke, Todesrettung | 2, 3, 4 | 1. temporäre TP · 2. Klassenressourcen · 3. Rasten |
| 14 | Initiative-Tracker | vorhanden | – | nach dem Praxistest feinschleifen |
| 15 | Schnellangriffe | teilweise: Angriffe aus Gegnerbögen für die SL | 2, 17 | 1. Angriffe der Spielerfiguren · 2. Ziel wählen · 3. Schaden vorschlagen |
| 16 | Status- und Effektverwaltung | vorhanden: Dauer, Symbole am Token, Freigabe je NSC, Konzentration | 3 | 1. eigene Effekte · 2. Auswirkungen auf Würfe |
| 17 | Würfelinterface | geplant; einzelne Würfe gibt es an ihrer jeweiligen Stelle | 1 | 1. gemeinsames Wurffenster · 2. Vorteil und Bonus · 3. Verlauf |
| 18 | NSC-Verwaltung | teilweise: Gegnerbögen, Gruppen gleicher Gegner, Rolle je Token | 2, 6 | 1. Suche und Übersicht · 2. Notizen und Vorlagen |
| 19 | Encounter-Manager | teilweise: Verstärkung ab Runde X | 14, 18 | 1. Begegnungen speichern · 2. auf die Karte setzen · 3. Schwierigkeit anzeigen |
| 20 | Journalverwaltung | vorhanden: Quests, SL-Journal, Freigaben, Kartenmarkierungen | 4 | 1. Suche und Filter · 2. Ausgabe als Datei |
| 21 | Karten- und Token-Steuerung | teilweise: Marker, Pointer, Ping, Knöpfe der neuen Oberfläche | 5 | 1. Schnellmenü am Token · 2. Seitenwechsel für die SL |

**Grundlage zuerst:** 1, 2 und 4 tragen fast alles andere. Danach 3 und 6, erst dann HUD, Inventar und Zauberbuch.

## Weitere Wünsche des Nutzers

- **Zeit-Funktion überarbeiten** (T2). Offen: Kalender oder Zug-Timer, und was soll sich ändern?
- **Umzug auf den Charakterbogen 2024.** Solange beide Bögen in Benutzung sind, bleiben beide unterstützt.

## Ideen, nicht zugesagt

- Riesen-Felswurf: Angriff und Schaden mit einem Klick, dazu ein animierter Fels
- Fallen und Auslöser beim Betreten eines Feldes
- Stimmungs-Schalter für Licht, Wetter und Musik
- Zufallsbegegnungen nach Region, Ergebnis nur für die SL
- Sparmodus für schwächere Rechner

## Bewusst nicht geplant

- Fassung ohne Tampermonkey oder eine Leiste auf der Karte (am 30.12.2026 gestrichen)
- eigener Server
