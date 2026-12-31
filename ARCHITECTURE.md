# Technische Architektur

## Überblick

```
Roll20-Server (Mod-Sandbox)                  Browser jedes Teilnehmers
┌──────────────────────────────┐            ┌───────────────────────────────────┐
│ src/InterfaceUpdate.js       │            │ src/InterfaceUpdate-Overlay.user.js│
│ Daten, Regeln, Rechte        │ ─ Flüster- │ (Tampermonkey)                    │
│ state.IniLeiste              │  nachricht→│ Darstellung und Bedienung         │
│ Zugreihenfolge, Tokens, Bögen│ ← !leiste ─│ localStorage                      │
└──────────────────────────────┘   im Chat  └───────────────────────────────────┘
```

- Die **Mod** ist die einzige Quelle der Wahrheit. Sie rechnet, prüft Rechte und entscheidet, was wer sehen darf.
- Das **Browser-Skript** zeigt an und schickt Befehle. Es ändert nie selbst Spieldaten.
- Beide sprechen nur über den Roll20-Chat, es gibt keinen eigenen Server. Format: `ROLL20_API.md`.

## Mod (`src/InterfaceUpdate.js`)

Ein Modul `InterfaceUpdate`, gegliedert in: Einstellungen (`CFG`), Daten lesen, Zeichnen, Marker, Verbindung zum Browser-Skript, Zugwechsel, TP und Konzentration, Rettungswürfe, Todesrettung, Aktionen, Flächenschaden, Heiltränke, eigene Figuren, Initiative, Befehle, Journal, Beute, Kalender, Einstellungen mit Erklärung.

**Ablauf:** `on('ready')` → `initState()` → `tidy()` → `clear()` (löscht alte, selbst erzeugte Objekte) → Ereignisse anmelden → jede Sekunde und nach jedem Befehl `safeDraw()`.

`safeDraw()` führt die Schritte aus `STEPS` nacheinander aus: Runde, Runde der Spieler, Konzentration, Todesrettung, Verstärkung, Zustände am Token, Kamera, Marker, Browser, Fehlendes Skript. Jeder Schritt ist einzeln abgesichert, ein Fehler hält die anderen nicht auf. Derselbe Fehler wird höchstens einmal pro Minute gemeldet.

| Funktion | Aufgabe |
|---|---|
| `readModel(full, pid)` | baut die Liste für die Leiste, `full = true` mit Verdeckten (nur SL), sonst aus Sicht des Spielers `pid` |
| `playerPage`, `visibleTo`, `mayControl`, `ownsOpen` | Seite eines Spielers, was er sieht, was er bedienen darf, welche Figuren persönlich ihm gehören |
| `isSecret`, `reportVisible` | entscheidet, ob eine Meldung öffentlich, nur an eine Gruppe oder nur an die SL geht |
| `trackRound()` | erkennt Zugwechsel an der Reihenfolge, auch bei den Roll20-Pfeilen |
| `syncOverlay()` | vergleicht je Empfänger genau das, was er sehen darf, und sendet nur bei Änderungen |
| `onChat()` | alle Befehle; Spielerbefehle stehen vor der SL-Prüfung, der Rest dahinter |
| `remindScript()` | meldet nach 45 Sekunden, wem das Browser-Skript fehlt |

**Gegnerbögen:** Das Browser-Skript fragt mit `bogen` nach den NSC, deren Bogen im SL-Modell unter `who[].c` steht. `readFoe()` liest `sheet2014()` (einzelne Attribute) oder `sheet2024()` (Attribut `store`, Angriffe und RK bevorzugt über `getSheetItem`) und liefert für beide dieselbe Form. Höchstens vier Bögen werden gleichzeitig gelesen (`limiter`). `getSheetItem` läuft über eine eigene Warteschlange (`nextAsk`): höchstens vier offene Abfragen für Gegnerbögen, vier weitere für Würfe der Spieler. Abbrechen geht nicht, deshalb zählen auch aufgegebene mit, bis sie antworten oder 60 Sekunden alt sind. Schweigt ein Bogen, macht er Pause (`mute`); eine späte Antwort beendet sie nur, wenn danach keine weitere Zeitüberschreitung kam (`silence`). `foeGen` zählt Änderungen je Bogen, Gelesenes gilt nur bei gleicher Zahl davor und danach. Nicht lesbare Werte sind `null`, nie geraten. Jeder Wurf nennt die Prüfsumme `rev` des angezeigten Bogens; passt sie nicht mehr, wird neu geladen statt gewürfelt. Nur die SL darf fragen und würfeln, geprüft vor und nach dem Lesen. Angezeigt wird in `showFoes()`, der Zustand des Fensters liegt in den persönlichen Einstellungen.

**Zustände von NSC:** `fxOpen(tok)` entscheidet für Leiste und Statussymbol, ob Spieler sie sehen. Offen ist nur, was die SL am Token freigegeben hat (`fxSee`), oder eine sicher erkannte Spielerfigur. Eine allgemeine Freigabe gibt es nicht. Alles, was einen Zustand verraten könnte, muss `fxOpen` fragen, auch Aufforderungen und Ergebnisse (`checkConcentration`, `rollConc`, `asksFor`).

**Spielerfigur oder NSC:** `sheetInfo(id).kind` ist `pc`, `npc` oder leer für „nicht sicher“. Belegt sind `appState` (2024) und `npc` (2014). Von Hand festgelegt (`roles`) geht vor. Gelesenes gilt nur, solange die Attribute noch vorhanden und unverändert sind, auch wenn Roll20 kein Ereignis schickt.

**Flächenschaden zurücknehmen:** `row.lost` merkt sich verlorene Konzentration. Entfernt die SL sie von Hand oder setzt sie neu, verwirft `forgetLost()` das, eine Handlung von Hand geht vor.

**Beschädigter Spielstand:** `initState()` prüft Zustände, Verlauf und Belege eintragsweise (`keep`, `cleanFx`, `cleanStep`). Gültiges bleibt, der Rest fällt weg und wird der SL einmal gemeldet.

**Statussymbole:** `syncMarks()` überträgt Zustände auf `statusmarkers` der Tokens, nur in dieser Richtung. `S().marks` merkt sich die eigenen Symbole, alle anderen bleiben unangetastet. Geschrieben wird nur bei Änderungen.

**Stand je Seite:** `S().pages` hält für jede Spielerseite fest, wer dort sichtbar am Zug ist, dazu Runde und Uhr. Alles, was Spieler sehen, geht über `pageState(page)` und `publicEntry(o, page)`. Es ändert sich nur, wenn auf dieser Seite eine sichtbare Figur drankommt. Vor jedem Schritt hält `freeze()` Zustände und Haken der sichtbaren Figur in `h` fest, `showRound()` verwirft sie beim nächsten sichtbaren Zug. Zustände von Hand immer über `changeEffects()` ändern, sonst laufen interne und sichtbare Fassung auseinander.

**Zeichnen auf der Karte:** nur noch der Marker um das Token am Zug. Je Spielerseite liegt ein öffentlicher Marker auf der eingestellten Ebene, ein zweiter (`gm`) auf der SL-Ebene, wenn ein Verdeckter dran ist. Animierte WebM drehen sich selbst und kosten keine Schreibzugriffe.

## Browser-Skript (`src/InterfaceUpdate-Overlay.user.js`)

Abgeschirmte Bereiche (Shadow DOM), damit sich Roll20 und das Skript beim Aussehen nicht stören:

| Element | Inhalt |
|---|---|
| `#inileiste-overlay` | Leiste, Journal, Einstellungen, Hinweise |
| `#iu-ansicht` | neue Oberfläche (Werkzeuge, Ebenen, Seitenleiste, Zoom) |
| `#iu-schalter` | Augen-Knopf |
| `#iu-tipp` | Beschriftung beim Überfahren |

**Ablauf:** `begin()` → `start()` wartet auf den Chat → `startView()` → `MutationObserver` auf `#textchat` → nach 3 Sekunden `verbinden` → ab dann hält eine stille Meldung alle 2 Minuten die Verbindung.

**Ansichten** (`prefs.view`): `roll20` Roll20 mit Leiste · `leiste` nur Leiste · `karte` nur Karte · `ohne` Roll20 ohne Leiste · `neu` neues Interface. F8 wechselt, zweimal Umschalt+F8 setzt die eigene Ansicht zurück. Die neue Oberfläche bedient die Originalknöpfe von Roll20 im Hintergrund, sie ersetzt keine Roll20-Logik.

**Bildschirm ↔ Karte:** Roll20 bietet dafür keine Schnittstelle. `solveView()` vergleicht die Bildschirmposition der Token-Anzeigen mit den Kartenkoordinaten der Tokens und lässt sie über Zoom und Ausschnitt abstimmen. Ohne Tokens auf der Seite geht es nicht, dann zeigt die Mod den normalen Roll20-Ping.

**Speicher im Browser:** `localStorage['inileiste-einstellungen']`, nur Ansicht und Tasten der Person.

## Sicherheit

- **Schlüssel:** Beim Verbinden schickt der Browser eine Zufallszahl. Die Mod antwortet mit einem 16-stelligen Schlüssel für diesen Spieler. Danach nimmt das Skript nur Nachrichten mit diesem Schlüssel an. So kann niemand durch getippten Text eine falsche Leiste zeigen.
- **Nichts doppelt speichern:** Das Browser-Skript wiederholt unbestätigten Inhalt mit derselben Kennung (`sendSafe`). Die Kennung gehört zum Entwurf, nicht zum Inhalt: Zwei gleiche Notizen sind zwei Vorgänge. Nicht bestätigte Schnellnotizen warten einzeln in `jotWaiting`, jeweils mit Text, Sichtbarkeit, Markierung und Kennung. Nie zusammenführen, sonst gerät Geheimes in eine öffentliche Notiz. Die Mod merkt sich Erledigtes je Spieler eine Stunde lang, höchstens 300 Vorgänge (`done`), und bestätigt es nur noch einmal. `doneTo` hält fest, bis wann Belege weggefallen sind. Eine Wiederholung aus dieser Zeit wird nicht gebucht, sondern mit Hinweis abgelehnt (`addReceipt`).
- **Namensgleichheit:** Roll20 flüstert nach Namen. Heißt jemand oder eine Figur wie die SL, geht es über `/w gm`. Ist ein Spieler verwechselbar, liefert `address()` nichts und die Zustellung pausiert, bis der Name eindeutig ist. `hold()` merkt vor, wem etwas fehlt; danach kommen Schlüssel, Leiste und Journal neu, keine alten Einzelnachrichten. Höchstens zwölf Tabs je Spieler warten auf den Schlüssel, das Browser-Skript meldet sich einmal je Minute neu.
- **Vor dem Schlüssel** nimmt das Skript keinerlei Nutzdaten an. Nach einem Schlüsselwechsel gilt nur noch der neue.
- **Seiten:** Leiste, Pointer, Ping und Markierungen richten sich nach der Seite des jeweiligen Spielers. Nebel und Sichtlinien berücksichtigt die Mod nicht.
- **Nummern:** Spieler bekommen eigene, lückenlose Nummern für Journal, Beute, Figuren und Pakete, damit fehlende Nummern nichts verraten.
- **Filterung in der Mod:** Verdecktes, SL-Einträge und Token-IDs verlassen die Mod nur in Richtung SL.
- **Grenzen im Spielspeicher:** 1500 Journal-Einträge, 2 Millionen Zeichen, 400 Beutestücke, 6000 Zeichen je Eintrag.

## Tests

| Datei | Prüft | Bricht bei Fehler ab |
|---|---|---|
| `tests/mod.test.js` | Mod in nachgebauter Sandbox, Jumpgate und alter Tisch (rund 2 Minuten) | ja |
| `tests/mod.sicherheit.test.js` | Rechte, Geheimnisse, Obergrenzen, getrennte Gruppen, beide Tischarten | ja |
| `tests/overlay_basis.py` | Leiste, Pointer, Ping, Journal, Entwürfe, Porträts | ja |
| `tests/overlay_ansichten.py` | Ansichten, neue Oberfläche, Einstellungen | ja |
| `tests/overlay_kampf.py` | Aktionen, Flächenschaden, Beute, Kalender | ja |
| `tests/overlay_gegner.py` | Fenster der Gegnerbögen | ja |
| `tests/mod.audit.js [Mod]` | Leerlauf, Geheimnisverrat, Robustheit | ja |
| `tests/overlay_speichern.py` | Speichern ohne Bestätigung, Anmelden nach langer Pause (`SKRIPT=Pfad` prüft eine andere Fassung) | ja |
| `tests/umzug.test.js`, `tests/umzug_helfer.py` | Werkzeug für den Datenumzug, nicht Teil von Interface Update | ja |
| `tests/overlay_sicherheit.py [Skript]` | Schlüsselaustausch, Fälschungen, Wachstum des Chats | ja, Leerlauf nur als Ausgabe |

`tests/welt.js` ist die nachgebaute Roll20-Welt, `tests/bruecke.py` die Gegenstelle zum Browser-Skript. Mit `MOD=/pfad/datei.js` laufen die Mod-Prüfungen gegen eine andere Fassung.

Sollwerte der letzten beiden: „per Name verschickt? false“, „trotzdem aktualisiert? true“, „Unbehandelte Fehler: 0“, „beide Fassungen erhalten? true“, alle „Fälschung angenommen? False“, Leerlauf der Mod um 0,7 ms je Sekunde (Abbruch ab 5 ms), rund 28 Chat-Elemente nach 3000 Pointer-Nachrichten.

## Bekannte Schwächen

- Das Browser-Skript hängt an Element-Namen von Roll20 (Liste in `ROLL20_API.md`). Ändert Roll20 sie, fallen Teile aus.
- Beide Teile sind große Einzeldateien, weil Roll20 und Tampermonkey das so am einfachsten aufnehmen.
