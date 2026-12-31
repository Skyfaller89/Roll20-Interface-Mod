# Schnittstellen und Datenstrukturen

## Benutzte Roll20-Mod-Funktionen

`on` · `state` · `Campaign` · `getObj` · `findObjs` · `createObj` (`graphic`, `path`/`pathv2`, `handout`, `pin`) · `sendChat` (geflüstert, `noarchive`) · `sendPing` · `playerIsGM` · `randomInteger` · `log` · `getSheetItem` (asynchron, Sandbox 1.5)

**Eigenheiten**

- Bilder: Mods dürfen nur Bilder aus der eigenen Bibliothek setzen, in der Größe `thumb`. `usable()` prüft und wandelt um.
- `Campaign().get('_release') === 'jumpgate'` unterscheidet neuen und alten Tisch: `pathv2` mit `x`/`y` statt `path` mit `left`/`top`.
- `getSheetItem` kann nie antworten. Deshalb gibt es eine Zeitgrenze.
- Änderungen der Zugreihenfolge durch die Mod lösen kein eigenes Ereignis aus. Deshalb wird jede Sekunde geprüft.
- `Campaign().get('playerspecificpages')` ist `false` oder ordnet Spielern Seiten zu. Die Mod liest es als Objekt und als JSON-Text.
- Statussymbole: `statusmarkers` ist eine Liste mit Kommas, `@1` bis `@9` hängt eine Zahl an. `Campaign().get('token_markers')` liefert alle Symbole des Spiels, eigene heißen `Name::Nummer`. Farbpunkte gibt es immer, das Standardset lässt sich entfernen.
- Klammern, `|` und `}` in Abfragen (`?{…}`) stören Roll20. Texte darin mit `esc()` behandeln.

## Chatbefehle

`!leiste <Befehl>`, gleichwertig `!interface <Befehl>`. Ohne Befehl: Menü für die SL.

### Für alle

| Befehl | Wirkung |
|---|---|
| `weiter` | nächster Zug, wenn die Person das darf |
| `trank [klein\|gross\|ueberlegen\|vorzueglich] [Token]` | Heiltrank würfeln und TP eintragen |
| `initiative [normal\|vorteil\|nachteil] [Token]` | Initiative würfeln |
| `initbonus <Token\|auswahl> <Zahl> [Modus]` | Bonus merken, wenn der Bogen ihn nicht liefert |
| `notiz <Text>` | Journal-Eintrag (SL: SL-Journal, sonst Gruppe) |
| `datum` | Datum, Wetter und Reise |
| `konz`, `tod`, `akt` | Knöpfe für Konzentration, Todesrettung, Aktionen |

Intern vom Browser-Skript: `verbinden neu|still <Zufallszahl>`, `trennen`, `j …`, `ping <Seite> <x>,<y>`, `pingersatz <Kennung>`, `spur <Seite> <Punkte>`.

### Nur Spielleitung

| Bereich | Befehle |
|---|---|
| Kampf | `start`, `zurueck` (auch `zurück`), `sortieren`, `runde`, `aufruf`, `leeren ja`, `liste` |
| Werte | `ini <Zahl>` (Auswahl), `wert <Schlüssel> <Zahl\|+n\|-n>`, `eintrag <Zahl> <Name>`, `weg <Schlüssel>` |
| Zustände | `zustand <Name> [Runden]`, `zustandfuer <Token> <Runden> <Name>`, `zustandweg <Token\|alle> [Name]`, `zustaende` |
| TP | `schaden <Token> <Zahl>`, `heilen <Token> <Zahl>`, `flaeche …`, `flaechefix …` |
| Verstärkung | `verstaerkung <Runde>` (Auswahl auf der SL-Ebene, 0 = nicht mehr) |
| Marker | `marker <spieler\|npc\|speichern> [Faktor 1–2]` (Auswahl), `marker <Nummer> [spieler\|npc\|alle]`, `marker aus`, `markerliste`, `markermenue`, `markergroesse <1–4>`, `rolle <spieler\|npc\|auto> [Token]`, `drehen`, `effekt`, `ebene <foreground\|objects>` |
| Kalender | `kal`, `kal datum <Tag> <Monat> <Jahr>`, `kal region <kueste\|norden\|berge\|eis\|sueden>`, `kal tag <±n>`, `kal wetter`, `kal reise <Meilen> <Tempo> <Ziel>`, `kal reisetag`, `kal reiseende`, `kal aus` |
| Einstellungen | `einstellungen [Gruppe]` (auch `hilfe`), `stelle <Name> <Wert>`, `standard ja` (auch `reset ja`), `extras`, `verwalten`, `an`, `aus`, `neu` |
| Umschalter | `verletzt`, `besiegte`, `gruppen`, `ansage`, `gegnerinfo`, `spielerpins`, `gemeinsam`, `aktionen`, `kamera`, `quelle`, `tpbalken <1–3>`, `timer <Sekunden>` |
| Zustände freigeben | `sicht <sl oder alle> [Token]`, ohne Token für die gewählten NSC |
| Gegnerbögen | `bogen [neu] <Bogen …>` (höchstens 20), `bogenlink <Bogen>`, `npcwurf <Token> <Was> <Fassung> [offen]` (Fassung = `rev` des Bogens, sonst lädt die Mod neu statt zu würfeln): `a0`–`a5` Probe, `s0`–`s5` Rettungswurf, `f<Nr>` Fertigkeit, `x<Abschnitt>.<Nr>` Eintrag |
| Sonstiges | `zeige <Token>` (Ping nur für die SL), `cfg` (Einstellungen an den Browser) |

Seit 7.0 entfernt: `karte`, `folgen`, `größe`, `hier`, `oben`, `immer`, `verdeckt`, `knoepfe`, `leistenmenue`, `bild`.

## Nachrichten Mod → Browser

Geflüstert, im Chat ausgeblendet. Alle außer `INIKEY1` enden mit `K<Schlüssel>:` (16 Zeichen).

| Nachricht | Inhalt |
|---|---|
| `INIKEY1:<Zufallszahl>:<Schlüssel>:` | Antwort auf `verbinden` |
| `INILEISTE1:<hex>:` | Zustand der Leiste: JSON → `encodeURIComponent` → Hex |
| `INIJRN1:<Paket>:<Teil>:<Teile>:<Daten>:` | Journal, Beute, Einstellungen; URI-kodiertes JSON in Stücken zu 6000 Zeichen |
| `INISPUR1:<Spieler>:<Farbe>:<Seite>:<Punkte>:` | Leuchtspur des Pointers |
| `INIPING1:<Spieler>:<Farbe>:<Seite>:<x>,<y>:` | Ping |

### `INILEISTE1`

| Feld | Bedeutung |
|---|---|
| `t` | Zeitstempel, Älteres wird verworfen |
| `gm`, `next` | ist SL, darf weiterschalten |
| `off`, `round`, `wounds` | ausgeschaltet, Runde, Verletzungen zeigen |
| `time` | `{ total, left }` in ms, nur bei aktivem Timer |
| `you` | `''`, `next` oder `now` |
| `color` | Roll20-Farbe des Spielers |
| `acts`, `ask`, `roll` | Aktionen, offene Würfe, Aufruf zur Initiative |
| `cal` | Kalender |
| `jrev`, `jpin` | Stand des Journals, darf Markierungen setzen |
| `list[]` | Figuren, siehe unten |

`list[]`: `key` (Spieler: laufende Nummer je Seite), `id` (nur SL), `active`, `side` (`ally`, `foe`, `other`), `value`, `label`, `src`, `alt` (Ersatzbild), `hidden`, `hurt` (0–3), `down`, `fx[]` (`n` Name, `l` Restrunden), `count`, `nth`, `reinf`, `ds` (Todesrettung), `re` (Reaktion), `who[]` (nur SL: `i` Token, `n` Name, `h` TP, `u` Aktionen, `c` Bogen bei NSC, `-` ohne Bogen, `a` ist am Zug, `v` Zustände für Spieler sichtbar 0/1, nur bei NSC).

### Journal-Pakete (`INIJRN1`)

`{ all, set, loot }` alles · einzelne Einträge · `{ loot }` · `{ edit }` Bearbeiten erlaubt · `{ busy, n }` gerade gesperrt · `{ ok }` gespeichert, mit `alt: 1` war es das schon · `{ no }` nicht gespeichert, mit `old: 1` nicht mehr feststellbar (jeweils mit der Kennung aus `j teil`) · `{ cfg }` Einstellungen · `{ foe }` Gegnerbogen (nur SL).

**`foe`:** `i` Bogen, `none` nicht lesbar, `v` Bogenfassung, `rev` Prüfsumme, `n` Name, `ty` Art, `ac`/`acx` RK, `hp`/`hpf` TP, `sp` Bewegung, `ab[6]` je `[Wert, Modifikator, Rettungswurf]`, `sk[]` Fertigkeiten, `vu` `re` `im` `ci` Abwehr, `se` Sinne, `la` Sprachen, `cr` HG, `sec[]` `{ t Überschrift, a[] { n, x Text, hit, hq Bonus nicht lesbar, dmg[] { d, t }, r } }`. `null` heißt: im Bogen nicht lesbar.

Browser → Mod: `!leiste j teil <Kennung> <Teil> <Teile> <Daten> [w<Sekunden>]` für Texte und Beute (`w` kennzeichnet eine Wiederholung und nennt die Zeit seit dem ersten Versuch), höchstens 40 Teile zu je 1500 Zeichen, unvollständige verfallen nach 60 Sekunden. Texte und Beute bestätigt die Mod mit `ok` oder `no`. Dieselbe Kennung mit demselben Inhalt wird nur noch einmal bestätigt, nicht noch einmal ausgeführt. Dazu `j lade` (höchstens alle 2 Sekunden), `sperre`, `frei`, `weg`, `pin`, `pinweg`, `quest`, `zeige` mit Nummer des Eintrags.

## Spielspeicher `state.IniLeiste`

Aktuelle Stufe: `ver: 13`. Vorgaben in `freshState()`, beschädigte Werte ersetzt `initState()`.

| Feld | Inhalt |
|---|---|
| `on`, `round`, `turnTime`, `turnAt`, `turnAtPub`, `pubTurn`, `call` | Ablauf des Kampfs |
| `clients`, `keys` | angemeldete Browser und ihre Schlüssel (**geheim halten**) |
| `effects`, `undo` | Zustände je Token, Verlauf fürs Zurückgehen (`was` Zustände vor dem Zugende) |
| `marks` | je Token `{ want, set[] }`: Statussymbole, die von der Mod stammen |
| `done` | je Spieler erledigte Speichervorgänge `[Kennung, Prüfsumme, Zeit]`, eine Stunde lang, höchstens 300 |
| `doneTo` | je Spieler die Zeit, bis zu der Belege weggefallen sind |
| `fxSee` | je Token `true`/`false`: Zustände für Spieler sichtbar. Ohne Eintrag verborgen |
| `roundPub` | Runde aus Sicht aller Spieler zusammen |
| `pages` | je Spielerseite `{ k, r, at, h }`: sichtbare Figur am Zug, Runde, Beginn des Zugs, festgehaltene Ansicht `{ list Zustände, u Haken }` während unbemerkter Züge |
| `reinf`, `ds`, `acts`, `inits` | Verstärkung, Todesrettung, Aktionen, Initiativeboni |
| `effect`, `marker`, `markers`, `gallery`, `factors`, `roles`, `spin`, `markerSize`, `layer` | Marker |
| `hurt`, `skip`, `group`, `soon`, `hpBar`, `foeSecret`, `shareInit`, `useActs`, `camera`, `source`, `playerPins`, `tokenFx` | Einstellungen. `foeSecret` gilt nur für Verletzungen und Reaktion |
| `journal` | `{ n, rev, on, pub, list[], books }`, `on` und `pub` sind Nummer und Stand für Spieler |
| `loot` | `{ n, r, g, on, coins, items[], log[] }` |
| `cal` | `{ on, day, region, w, trip }` |
| `portraits`, `objs` | Ersatzbilder, selbst erzeugte Kartenobjekte |

**Journal-Eintrag:** `i` Nummer (SL), `o` Nummer für Spieler (nur Gruppe), `k` Buch (`gr` Gruppe, `sl` nur SL), `d` Datum, `t`/`u` erstellt/geändert, `a`/`b` Verfasser/Bearbeiter, `p` Spieler-ID, `h` Titel, `x` Text, `q` Quest (`offen`, `erledigt`, `gescheitert`), `gm` von der SL, `s` geteilt, `m` Karte, `pin`, `r` Stand.

**Beutestück:** `i`, `o` Nummer für Spieler (nur sichtbare), `n` Name, `c` Anzahl, `x` Notiz, `to` Besitzer, `v` verdeckt. Münzen: `pm`, `gm`, `em`, `sm`, `km`.

**Textformat im Journal:** `# Überschrift`, `- Liste`, `**fett**`, `*kursiv*`, `{rot|Text}` (auch `blau`, `gruen`, `gold`, `lila`), `[Text](https://…)`.

## Benutzte Teile der Roll20-Seite

`#textchat`, `#textchat-input` · `#rightsidebar`, `#sidebarcontrol` · `#master-toolbar` · `#page-toolbar` · `#babylonCanvas`, `#editor-wrapper canvas` · `#tabletop-ui-layer .overlay`, `.nameplate-container` · `window.Campaign.activePage()`, `window.is_gm`

Diese Namen sind nicht offiziell zugesichert und können sich mit jedem Roll20-Update ändern.
