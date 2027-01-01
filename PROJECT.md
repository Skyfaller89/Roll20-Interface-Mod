# Interface Update – Projektvision und Zielsetzung

Stand: 01.01.2027 · freigegeben: Mod 7.0, Browser-Skript 8.0 · in Prüfung: Mod 8.5, Browser-Skript 9.6

## Worum es geht

Interface Update (früher „IniLeiste“) ist eine Erweiterung für Roll20. Sie wird für die D&D-Kampagne **Sturmkönigsdonner** gebaut und ersetzt die Listenansicht der Zugreihenfolge durch eine animierte Leiste mit Porträts, im Stil von Baldur's Gate 3. Dazu kommen Kampfhilfen, ein Kampagnen-Journal im Stil von D&D Beyond und auf Wunsch eine komplett neue Oberfläche.

## Ziele

1. **Übersicht im Kampf:** Alle sehen jederzeit, wer dran ist und wer folgt, auch beim Zoomen und Verschieben der Karte.
2. **Weniger Klickarbeit für die Spielleitung (SL):** Initiative, Schaden, Zustände, Heiltränke und Rettungswürfe laufen über die Leiste.
3. **Kein Verrat:** Was verdeckt ist, erreicht die Browser der Spieler gar nicht erst.
4. **Jeder stellt seine eigene Ansicht ein**, ohne die der anderen zu verändern.

## Nutzer und Umgebung

| Punkt | Stand |
|---|---|
| Auftraggeber | Spielleitung der Kampagne, spricht Deutsch |
| Roll20 | höchstes Abo, Mod-Skripte verfügbar, Sandbox 1.5 |
| Tisch | Jumpgate |
| Charakterbögen | D&D 5E **2014 und 2024** gleichzeitig in Benutzung |
| Browser | Edge mit Tampermonkey, bei SL und Spielern |

## Feste Entscheidungen des Auftraggebers

- Das Projekt läuft **nur als Kombination** aus Roll20-Mod und Tampermonkey-Skript. Eine Fassung ohne Tampermonkey gibt es seit Mod 7.0 nicht mehr.
- Wer am Zug ist, wird ein Drittel größer gezeigt. Der Initiativewert steht unter dem Porträt.
- Porträts kommen von den Token-Bildern.
- Marker um das Token am Zug: bläulich-weiß für Spieler, rot für NPC, automatischer Wechsel, dezenter Strahlenkranz, langsame Drehung statt Pulsieren.
- Icon-Set der neuen Oberfläche: „Abenteuer“ in Weiß.
- Pointer und Ping nutzen die Roll20-Farbe des jeweiligen Spielers. Die Tasten sind frei wählbar.
- Ein verdeckter Gegner wird den Spielern weder angezeigt noch auf andere Weise verraten. Ist alles sichtbar, ist einfach die nächste Figur am Zug.
- Gegnerbögen für die SL nach dem Vorbild von D&D Beyond: Sie öffnen sich mit der Initiative, kleiner dargestellt, minimierbar und ausblendbar.
- Zustände stehen in der Leiste **und** als Symbol am Token.
- Zustände von NSC sieht nur die SL, bis sie das Token für die Spieler freigibt.
- Sind zwei Spielernamen gleich, darf die Leiste dieser Spieler pausieren, bis ein Name geändert ist.
- Nebel und Sichtlinien zählen vorerst nicht als „verdeckt“.
- Spieler sehen im Journal nur Quests, von der SL Geteiltes und die Einträge der Gruppe.

## Strategie: erst stabil, dann mehr

Entscheidung des Projektleiters vom 31.12.2026: **Erst stabilisieren, dann in der Praxis testen, anschließend optimieren und schließlich erweitern. Qualität vor Funktionsumfang.** Bis zur stabilen Basisversion gilt ein Feature-Freeze (`AGENTS.md`), Phasen und langfristige Funktionen stehen in `ROADMAP.md`.

**Die Basisversion wird freigegeben, wenn alles erfüllt ist:**

- [ ] keine bekannten Sicherheitsprobleme, die eine Freigabe verhindern
- [ ] kein bekannter erheblicher Datenverlust, keine doppelten Buchungen
- [ ] alle automatischen Tests bestanden
- [ ] Praxistest im echten Roll20 erfolgreich
- [ ] Bogen 2014 und 2024 ausreichend bestätigt
- [ ] unabhängige Gegenprüfung durch ChatGPT
- [ ] Umzug der echten Spieldaten in einer Kopie geprüft, mit Rückweg (`DATENUMZUG.md`)
- [ ] Dokumentation vollständig
- [ ] ausdrückliche Freigabe durch den Projektleiter

Erst danach kommt der Zweig in `main`.

## Zusammenarbeit

Entscheidung des Projektleiters vom 01.01.2027: Claude und ChatGPT arbeiten eigenständig und abgestimmt über GitHub, beide lesen und schreiben dort. Der Nutzer übernimmt nur die Projektleitung, trifft Entscheidungen und erteilt Freigaben. Der Ablauf steht in `AGENTS.md`.

## Funktionsumfang

**Leiste:** Porträts mit Initiativewert, Rundenzähler, Zug vor/zurück, Sortieren, Werte ändern, eigene Einträge, Gruppen gleicher Gegner, verdeckte Gegner nur für die SL, Verletzungsgrad, Zustände mit Dauer, Verstärkung ab Runde X, Zug-Timer.

**Kampf:** Heiltränke, Initiative würfeln, Aktionen abhaken, Konzentrations-Wächter, Todesrettungswürfe, Flächenschaden mit Rettungswürfen aus beiden Bögen, Gegnerbögen mit Würfen für die SL.

**Karte:** Marker um das Token am Zug, Pointer mit Leuchtspur, Ping-Animation.

**Kampagne:** Journal mit Quests und Kartenmarkierungen, SL-Journal, Gruppenbeute, Kalender von Harptos mit Wetter und Reise.

**Oberfläche:** fünf Ansichten, Augen-Knopf, sechs Icon-Sets, Beschriftung beim Überfahren, Einstellungen mit Erklärung, Zurücksetzen.

## Nicht Teil dieses Repositorys

Die animierte Karte „Deadstone Cleft“ und das Import-Skript für Charakterbögen (`BogenImport2024.js`, Befehl `!bogen`) gehören zur selben Kampagne, sind aber eigene Arbeiten.

## Weiterlesen

`HANDOVER.md` (aktueller Stand) → `AGENTS.md` (Regeln) → `ARCHITECTURE.md` → `ROLL20_API.md`
