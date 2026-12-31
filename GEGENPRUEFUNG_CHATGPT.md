# Gegenprüfung ChatGPT – Interface Update 8.0 / 9.0

**31.12.2026 · Nicht freigegeben**

Repository: https://github.com/Skyfaller89/Roll20-Interface-Mod  
Zweig: `entwicklung/mod-7.1-browser-8.1`  
Geprüfter Commit: `c216bde7cf816910268d23c697906c25c42002a5`  
`main`: `53ea46718b3332d8b75a82618244e73865f35859`, unverändert.  
Vergleich der Korrekturen: `5f25eef...3027325` (ein Commit).

## 1. Urteil und Prüfgrenzen

**Keine Freigabe für den Produktiveinsatz.** Claudes Überarbeitung verbessert den ursprünglichen Kandidaten deutlich. Die neue NSC-Oberfläche ist sinnvoll aufgebaut, jedoch bestehen reproduzierbare Seitenkanäle, ein Konflikt mit manuell gepflegten Token-Symbolen und Risiken für die Korrektheit von Würfen. Insbesondere die echten 2024-Bögen sind noch nicht verifiziert.

Gelesen: HANDOVER.md, REVIEW_CLAUDE.md, TASKS.md, CHANGELOG.md, AGENTS.md; relevante Abschnitte aus beiden aktuellen Quelldateien, beide Quelldateien vollständig zur Syntaxprüfung geladen, Vergleich der beiden Code-Patches über GitHub, relevante Tests (`mod.sicherheit.test.js`, `welt.js`, `overlay_gegner.py`). Keine Archivfassung benutzt. Die Versionsköpfe entsprechen der Übergabe. Die angegebenen Zeilen beziehen sich auf c216bde, sofern nicht anders angegeben.

Ausgeführt: JavaScript-Syntaxprüfung beider Originaldateien mittels `new Function`. Fünf gezielte Verhaltensproben mit der unveränderten Mod aus c216bde und der Repository-Nachbildung `tests/welt.js` (JavaScript-Isolat; Ersatz für Node-vm und Timer, kein echtes Roll20, keine Browser-Tests). Der erste Lauf scheiterte am fehlenden console-Objekt des Isolats; mit einer Attrappe lief der zweite vollständig. Ergebnisse unten. Kein `npm test` ausgeführt: Der lokale Checkout scheiterte an der DNS-Auflösung von github.com. Claudes vollständiger Testlauf (Exit 0, 27 Prüfungen je Tischart) ist dessen Bericht, keine unabhängige Bestätigung. Externe Feldreferenzen über Websuche abgeglichen; kein echter Bogen ausgelesen. Einige Wiki-Seiten ließen sich nicht vollständig öffnen, daher keine vollständige Schema-Verifikation.

Keine Datei im Repository verändert, keine Commits, kein Merge. TASKS/HANDOVER nicht geschrieben (bekannter HTTP-403-Schreibblocker; in diesem Auftrag ausdrücklich keine Codeänderung). Diese Datei und der optionale, nicht angewendete Patch sind die Übergabe. `state.IniLeiste` wird nicht geändert. Die beiliegenden Korrekturvorschläge sind kein neuer Release-Kandidat.

## 2. Die neun Änderungen an meinem Kandidaten (5f25eef → 3027325)

| Nr. | Urteil | Begründung und verbleibende Punkte |
|---|---|---|
| 1 Getrennte Gruppen | Zustimmung mit Vorbehalt | `splitPages`, `isHidden`, `ownsOpen`, `reportVisible` trennen Empfängersicht und globale Sicht sinnvoll. Allerdings bleiben `pubTurn`, `roundPub` und `turnAtPub` global. F1/F2 unten. |
| 2 Kartenebene | Zustimmung zur Ebenenkorrektur | `SEEN_LAYERS` enthält `map`. Das ist für sichtbar platzierte Kartenobjekte sinnvoll, aber Sichtbarkeit ersetzt keine Bedienberechtigung. Bei Nebel/Licht ist das kein Nachweis. |
| 3 Flüstername | Widerspruch | `address` warnt nur und liefert weiterhin die mehrdeutige Adresse. Die Verbesserung des SL-Fallbacks und der ereignisgestützten Namenscache ist richtig. Die Entscheidung, private Spielerpakete inklusive Schlüssel trotzdem zu versenden, ist nicht sicher (F4). |
| 4 Alle Spieler | Zustimmung | `mayControl` erlaubt gemeinsame Steuerung, `ownsOpen` nur persönliche Hinweise. Das vermeidet Benachrichtigungen an jeden. Separat klären, wie gemeinsam kontrollierte NPCs geheim bleiben sollen (F3). |
| 5 `.message.whisper` | Teilzustimmung | Die ungeprüfte CSS-Klasse wäre eine Kompatibilitätsfalle. Sie ersatzlos wegzulassen macht Nonce und Schlüssel aber nicht zu einer kryptografischen Herkunftsprüfung. Herkunft in echten Chatnachrichten untersuchen; bis dahin keine Sicherheitsgarantie. |
| 6 Fremde Protokollnachrichten | Teilzustimmung | `stash` verhindert technischen Zeichensalat. Der Browser blendet allerdings auch fremde oder vom Spieler getippte Texte allein anhand von Präfix/Schlüsselmuster aus (F5). |
| 7 Langsame Porträts | Zustimmung | `shown` akzeptiert das erste erfolgreich geladene Bild, auch nach Ablauf der 8 Sekunden. Spätere Antworten überschreiben es nicht. Ladeversuche bei entfernten Gegnerkarten sollten ebenfalls abgebrochen werden (F12). |
| 8 Horde | Zustimmung | `reportVisible(rows)` bündelt Meldungen wieder und filtert pro Empfänger. Neue `rollFoe`-Meldungen umgehen diese Logik jedoch (F2). |
| 9 Liste je Seite | Zustimmung | `overlayData(pid, lists)` vermeidet mehrfachen Modellaufbau pro Seite; personenbezogene Felder bleiben getrennt. Das gilt nur solange die Liste ausschließlich seitenabhängig ist. Bei späterer Sichtlinie/Fog muss der Cache-Schlüssel erweitert werden. |

Zusatzkorrekturen: öffentliche Journalnummern, Paketnummern pro Empfänger, Speicherbestätigung und Begrenzung sowie die Rücknahme von Konzentration/Todesrettung sind sinnvolle Verbesserungen. Die Testabdeckung ist deutlich besser als in meinem Kandidaten. Ich bestätige nicht pauschal die vollständige Behebung aller alten A-/B-Funde; hier liegt der Schwerpunkt auf der beauftragten Gegenprüfung.

## 3. Sichere Codebefunde (S) und Reproduktionsfälle (R)

Schwere: hoch = Geheimhaltung oder erhebliche falsche Spielentscheidung; mittel = falscher Zustand/Wurf, Verlust einer Funktion oder unnötige Last; niedrig = Bedienbarkeit. R bedeutet im beschriebenen Isolat beobachtet, S statisch belegbar. Kein R ist ein Praxistest im echten Roll20.

### F1 – Rundenzahl und Timer verraten Züge anderer Spielerseiten (hoch, R)

Mod `showRound` 1414–1417, `newTurn` 591–597, `overlayData` 488–494, `publicEntry` 209–219; Browser `showRound` 1963–1967.

`roundPub`, `turnAtPub` und `pubTurn` existieren global. `isOpen(o[0])` ohne Seite bedeutet sichtbar für mindestens eine zugewiesene Seite, nicht für den konkreten Empfänger. Der Browser zeigt die empfangene Rundenzahl korrekt an; der Fehler liegt im Modell. Test: Quin auf Seite B mit höchster Initiative, Pia auf A. Nach Quins erstem Zug steht Pia vorn. Beim nächsten Weiter (Quin wieder vorn) wechselt die SL-Runde; Pias sichtbare Karte bleibt dieselbe. Gemessen: Pias Runde 1 → 2, eine zusätzliche Nachricht, aktive Karte p1 → p1. Damit ist der Seitenkanal belegt. Mit aktivem Timer aktualisiert `newTurn` zusätzlich die globale Startzeit; dies ist aus dem Code ableitbar, im Isolat nicht separat zeitlich gemessen. `announce` 571–578 kann bei geteilten Seiten ebenfalls private Ansagen zeitlich an fremde Zugwechsel koppeln. Normale Ein-Seiten-Fälle aus Claudes Tests (33–65) sind sinnvoll und bleiben erhalten.

Lösung: pro sichtbarer Seite einen öffentlichen Snapshot aus aktiver sichtbarer Figur, Runde, Zeitanker und Ansagestatus halten. Nur bei sichtbarem Übergang auf dieser Seite aktualisieren; bei Enthüllung, Seitenwechsel, Kampfstart und manueller Rundenänderung definiert synchronisieren. `roundPub` und bestehende gespeicherte Felder nicht umdeuten; ggf. neues Feld mit Migration. Kein bloßer Austausch von `isOpen` in `showRound`, da die übrigen Verbraucher ebenfalls betroffen sind. Der Patch enthält bewusst keine isolierte Halbkorrektur dieses komplexeren Zustandsmodells.

Zusätzlich: benutzerdefinierte Einträge (id `-1`, auch Roll20-Rundenzähler) gelten in `isOpen` 201–205 immer als öffentlich; ihre Formel kann bei `rotate` 514–520 eine sichtbare Wertänderung erzeugen. Geheime benutzerdefinierte Einträge lassen sich so nicht kennzeichnen. Klare Regel für öffentliche/SL-Einträge festlegen; eigener Test mit Rundenmarker.

### F2 – Offene Gegnerwürfe gehen an alle Spieler, auch auf fremden Seiten (hoch, R)

Mod `rollFoe` 1214–1247, insbesondere 1242–1247. Die Bedingung `open && !isHidden(tok)` prüft nur, ob die Figur auf irgendeiner Spielerseite sichtbar ist. Anschließend wird die Nachricht öffentlich gesendet. Test: NSC T5 auf Quins Seite B; Pia auf A; SL würfelt offen. Beobachtet: öffentliche Meldung `T5: Probe STÄ`, obwohl Pia diese Figur nicht sehen darf. Neben dem Namen können Angriffsnamen, Werte und Schadensarten verraten werden. Bei einem tatsächlich auf gmlayer stehenden Gegner bleibt der Wurf dagegen privat.

Lösung: verdeckt ausschließlich SL; offen nur kampagnenweit, wenn alle Nicht-SL-Empfänger die Seite sehen dürfen; sonst SL plus die berechtigten Spieler als private Empfänger. Keine Ausgabe an fremde Seiten. Bei Nebel/Licht reicht auch das noch nicht aus. Patch P1 schlägt genau diese Seitenfilterung vor. Namenskonflikte (F4) bleiben als weitere Sicherheitsgrenze.

### F3 – Statussymbole: gleiche Bildkennung kann fremde Symbole löschen (mittel, R)

Mod `marksFor` 681–694, `syncMarks` 696–709. `mine.set` speichert nur den Basistag. Ein nachträglich manuell geändertes Symbol mit gleicher Bildkennung wird beim nächsten Zustandswechsel als eigenes behandelt und entfernt. Test: Vergiftet 2 erzeugt `chemical-bolt@2`; ein Mensch/eine andere Mod ändert es zu `chemical-bolt@9,red`; alle Interface-Zustände entfernen. Beobachtet: nur `red` bleibt. Andersartige Symbole sowie vorab vorhandene gleichartige Symbole bleiben im Normalfall erhalten (Claudes Tests 105–129).

Lösung: zuvor tatsächlich geschriebene vollständige Markerzeichenfolge samt Anzahl mit der aktuellen vergleichen. Abweichende manuelle Werte erhalten. Patch P2 leitet die exakten bisherigen Werte aus `mine.want` und `mine.set` ab, ohne Migration der gespeicherten Struktur. Identische Zeichenfolgen aus zwei Quellen sind technisch nicht unterscheidbar; eine vollständige Besitzgarantie braucht exklusive Marker oder eine abgestimmte Konvention. Test für Duplikate, manuell entfernte/geänderte Symbole, andere Mods, Neustart.

### F4 – Mehrdeutige Flüsteradresse und Schlüssel bleiben riskant (hoch, S/Risiko der Zustellung)

Mod `address` 438–455, `sealOf`/`ini` 458–462, Verbindung 2172–2180; Browser `read` 2305–2327. Die Codeentscheidung, auch bei erkannter Mehrdeutigkeit an den Namen zu senden, steht fest. Eine falsche tatsächliche Roll20-Zustellung wurde nicht ausgeführt. Durch die neue Seiten- und Rechtefilterung können Spielerpakete Daten enthalten, die ein anderer Spieler gerade nicht sehen darf (Karte, Journal/privater Kontext, eigene Aktionen, Wurfaufforderungen, Empfängerschlüssel). „Nichts Geheimes der SL“ reicht also nicht aus. Auch die besondere Adresse `gm` sollte ausdrücklich behandelt werden. Cache-Invalidierung bei Umbenennung verbessert die Situation, eliminiert die Mehrdeutigkeit nicht.

Lösung: bei mehrdeutiger Adresse private Nutzdaten und Schlüssel nicht versenden, verständlichen Hinweis an SL geben; nach Auflösung vollständigen Snapshot erneut senden. Eindeutige Zustellung im echten Roll20 prüfen. Der Benutzer kann sich für Verfügbarkeit entscheiden, aber dann ist dies ausdrücklich eine Sicherheitsausnahme. Kein Patch ohne abgestimmte Zustellstrategie.

### F5 – Chat-Protokoll blendet fremden normalen Text aus (mittel, S)

Browser `read` 2305–2327. `stash` löscht Inhalt und blendet Element aus. Ein getippter Chattext mit Schlüsselantwort-Muster oder protokollähnlichem Präfix und passendem Suffix wird unabhängig von der Quelle entfernt, sogar bei falscher Nonce bzw. falschem Schlüssel. Vor dem Schlüsselaustausch werden keine Nutzdaten verarbeitet: das ist korrekt. Der Verlust normaler Chatnachrichten und die fehlende geprüfte Herkunft bleiben. Lösung: nur nachgewiesene technische Nachrichten ausblenden; Herkunftsmerkmale im echten Roll20 bestimmen, nicht auf eine unbestätigte CSS-Klasse verlassen. Test normale Unterhaltung, andere Tabs/SLs, Reload, abgelehnte Schlüsselantwort.

### F6 – NPC-Zauber im 2014-Bogen fehlen teilweise (mittel, S + Dokumentation)

Mod `sheet2014` 1122–1132. Der Regex erkennt `repeating_spell-cantrip` und `repeating_spell-1` bis `-9`, nicht `repeating_spell-npc`. Diese zusätzliche NSC-Sektion ist in der Roll20-Wiki dokumentiert [Q1]. Zauber in ihr werden komplett ignoriert. Die vorhandenen Grad-Listen sind nicht grundsätzlich falsch; sie decken nur nicht alle Varianten ab. `spellname_base`, Beschreibung, angeborene Zauber und SG sind weitere mögliche Felder. Patch P3 ergänzt eine separate, deduplizierte NSC-Zauberliste, ohne unbestätigte Grad- oder Angriffswerte zu erfinden. Regression mit beiden Sektionstypen, leeren Namen und echten importierten Zauberwirker-Bögen. Kein vollständiger Zauberbuch-Adapter.

### F7 – Fehlende Bogenwerte werden als scheinbar echte 10/+0 ausgegeben (hoch, R)

Mod `loadFoe` 1190–1204, `sheet2014` 1098–1106, `sheet2024` 1150–1151, `rollFoe` 1224–1235; Browser `statBlock` 1767–1780. Ein vorhandener Charakter ohne lesbare Wertekasten-Attribute wird als 2014 klassifiziert und erhält sechs Werte 10/0/0. Beobachtet beim leeren Testbogen: `v:2014`, leere RK/TP, sechs identische `[10,0,0]`, kein `none`. Die SL kann damit würfeln. Ein nicht sichtbarer oder nicht als Attribut gespeicherter Beacon-Store kann ebenfalls in diesen Pfad gelangen. Falsche Werte sind schlimmer als nicht verfügbare Werte.

Lösung: Sheet-Erkennung getrennt von Wertvalidierung; explizit fehlende Werte (`null` oder definierter Status), Anzeige „nicht lesbar“, Wurfknopf deaktivieren. `getSheetItem` für berechnete Felder bevorzugen [Q3]. Kein pauschales Raten. Im Patch nicht umgesetzt, weil Protokoll und Browser-Validierung gemeinsam geändert werden müssen.

### F8 – Browser lädt beim ersten Mal nur 20 verschiedene Gegnerbögen (mittel, S)

Browser `askFoes` 1728–1734, Mod `sendFoes` 1206–1211. `need.forEach` markiert auch nicht gesendete IDs als angefragt; tatsächlich werden nur die ersten 20 übertragen. Ohne weiteres Modell/Render nach 10 Sekunden bleiben die restlichen Bögen auf „wird gelesen“. Bei manuellem Refresh werden erneut dieselben ersten 20 gesendet. Lösung: in echten 20er-Paketen anfordern, nur gesendete IDs markieren; zusätzlich begrenzte parallele Arbeit und Zeitüberschreitungs-/Retry-Anzeige. Patch P4 beseitigt das Abschneiden, nicht die gesamte Laststeuerung. Test mit 21 und 41 unterschiedlichen Bogen-IDs.

### F9 – Mehrere Tokens desselben Gegners: Würfe und aktive Figur (mittel, S)

Mod `groupList` 157–175, `readModel` 251, Browser `showFoes` 1818–1828, 1852, `statBlock` 1767–1769. `c.tok = g.who[0].i` verwendet immer den ersten Token, nicht unbedingt den gerade aktiven. Zwei Tokens mit gleichem Bogen, verschiedene Initiativewerte/Sichtbarkeit: Der Wurf des aktuell aktiven Gegners kann mit dem Namen und Sichtbarkeitsstatus des anderen Tokens ausgegeben werden. In einer Gruppe ist `nth` auf lebende Mitglieder bezogen, während `who` auch besiegte enthält; daher nicht blind `who[nth-1]` nehmen. Lösung: SL-Payload um eindeutiges aktives Token ergänzen, bei fehlendem aktiven Mitglied Auswahl anbieten; Wurfziel kenntlich machen. TP-Zeilen behalten ihre individuelle ID. Tests: zweiter Token aktiv, erster besiegt, erster verdeckt, zweiter sichtbar, verschiedene Seiten; ggf. Wurf auf aktiven statt ersten.

### F10 – Versionsloser Cache kann falschen Angriff würfeln (hoch, S)

Mod `foeSheets`, `loadFoe`, `sendFoes`, `rollFoe` 1189–1227; Browser `foeData` 1670, `readFoe` 1735–1739, `statBlock` 1787–1794. Der Browser hält alte Bögen beliebig lange, die Mod kann den gleichen Bogen durch Refresh eines anderen SL-Fensters ändern. Angriffe werden ausschließlich über Abschnitts-/Listenindex adressiert. Ändert sich die Reihenfolge zwischen Anzeige und Wurf, kann ein anderer Angriff gewürfelt werden. `rollFoe` verwendet vorhandenen Cache auch nach Ablauf von 60 s; `none` wird im Browser wie ein erfolgreich geladener Bogen gemerkt. Lösung: stabile Zeilenkennung und Snapshot-Revision oder Abgleich beim Wurf; veraltete Anfragen ablehnen und Bogen aktualisieren; Invalidierung an Charakter-/Attributänderungen, begrenzter Cache, Retry für `none`, gleichzeitige Anfragen zusammenfassen. Kein ungeprüfter Umbau des Nachrichtenformats im Patch.

### F11 – Statusgeheimhaltung beruht auf Steuerung statt NPC-Klassifizierung (mittel bis hoch, R, fachliche Entscheidung)

Mod `marksFor` 681–692, `readModel` 237–251, `markerRole` 299–312. Ein NSC, dessen Bogen als NPC markiert ist, aber von einem Spieler gesteuert wird, gilt in der Gegnerbogen-Erkennung als NPC; beim Zustandsfilter gilt er hingegen als Verbündeter. Test: NPC-Flag aus Nachbildung, Charakter von Pia kontrolliert, `foeSecret=true`; Blind 2. Beobachtet: `bleeding-eye@2` und `fx=[Blind,2]` im Spielermodell. Das ist bei einem befreundeten Begleiter erwünscht, bei einem feindlichen kontrollierten NSC jedoch nicht. Kein Nachweis eines Lecks bei unkontrollierten Gegnern mit `foeSecret=true`: dort liefert `marksFor` tatsächlich []. Lösung: NPC-Rolle und Geheimhaltungs-/Feindrolle getrennt modellieren bzw. vom Nutzer festlegen. Bei unklarer Rolle konservative Sichtbarkeit. Nebel/Licht separat prüfen (V1).

### F12 – Bedienung, Ressourcen und Ladefehler (niedrig/mittel, S)

Browser `showFoes` 1835: Beim Entfernen sämtlicher Karten werden die Bild-Ladegenerationen nicht ungültig gemacht (anders als 1846 und 2194). Alte Timer können weiterlaufen. `placeFoes` 1698–1705 setzt Mindestbreite aus Zoom; sehr kleine Viewports können das Fenster abschneiden. `lifeRow` 1741–1758 leert Eingabe auch wenn `say` false meldet, und speichert zugängliche Namen beim ersten Erstellen, spätere Namensänderungen aktualisieren nicht alle Labels. Lösung: Ladevorgänge abbrechen, Fenster an nutzbaren Bereich anpassen, bei nicht verfügbarem Chat TP-Eingabe behalten, aktiven Wurf und Sichtbarkeit deutlicher kennzeichnen, Fehler-/Ladestatus anzeigen. Positiv: Minimierung/Ausblenden, individuelle TP-Eingabe, sichere DOM-Textknoten, Bild-/Zoomfunktion und Tastaturbedienung sind verständlich angelegt. Eine reale visuelle Bedienprüfung habe ich nicht ausgeführt.

### F13 – Veraltete Rechte nach asynchronem Lesen (hoch, S/Risiko)

Mod `onChat` 2231 und 2389–2395 schützt die neuen Befehle mit `playerIsGM`. `sendFoes` 1206–1211 sendet aber nach asynchronem Lesen ohne erneute Rollenprüfung. `rollFoe` 1214–1247 erhält keine Absender-ID und kann nach einer verzögerten Abfrage mit altem Tokenbezug weiterarbeiten. Ist währenddessen ein Rollenwechsel möglich, könnte ein zuvor berechtigter Empfänger danach noch Daten bekommen. Ob Roll20 einen Rollenwechsel mit gleicher ID in dieser Zeitspanne zulässt, ist nicht bestätigt. Lösung: unmittelbar vor Ausgabe Rolle/Tokenbindung erneut prüfen, bei Änderung verwerfen. Patch P1 ergänzt dies. Direkte Spielerbefehle und `who`-Felder sind im normalen Pfad serverseitig geschützt; kein Nachweis einer direkten NSC-Bogen-Übertragung an gewöhnliche Spieler ohne Rollenwechsel. Browser `readFoe` und `foeData` sollten bei Rollenverlust/Sitzungswechsel ebenfalls bereinigt werden (nur zusätzliche Robustheit, keine serverseitige Sicherheitsgrenze).

## 4. Charakterbogen-Adapter: fachlicher Abgleich und offene Vermutungen

| Bereich | Ergebnis | Empfehlung |
|---|---|---|
| 2014 Grunddaten | `npc_ac`, `hp`/max, `npc_hpformula`, `npc_speed`, `npc_challenge`, Attribute und die NPC-Aktionssektionen sind plausibel bzw. dokumentiert [Q1,Q2]. | Echte Fixtures; `npc_actype` vs. `actype`, berechnete vs. Basiswerte prüfen; direkte `getSheetItem`-Abfrage erwägen. |
| 2014 Angriffe | `attack_flag`, `attack_tohit`, `attack_damage`, zweite Schadensart und `attack_range` entsprechen der dokumentierten Struktur. | Reale Flag-Werte, komplexe Würfelformeln, zusätzliche Krit-Würfel und Einträge mit Beschreibung allein testen. `rollDamage` unterstützt nur ein enges Format. |
| 2014 Saves/Skills | `npc_<abbr>_save`, `npc_<skill>` sind plausible Ausgabefelder. Wiki unterscheidet auch `*_base` und Modifikatorfelder; fehlend und explizit 0 unterscheiden. | Ausgabewerte bevorzugen, bekannte Overrides übernehmen, fehlende Werte als solche ausweisen; PC-/NPC-Makro-Ergebnis vergleichen. |
| 2024 Store | `store.integrants.integrants` ist eine interne Struktur; ScriptCards beschreibt strukturierte Datensätze und Aliase [Q4]. Das bestätigt nicht alle Feldnamen im Kandidaten. | `getSheetItem` und echte gespeicherte/ausgerechnete Werte als Primärquelle; Versions-/Schemaerkennung. `loadFoe` darf nicht stillschweigend 2014 annehmen. |
| 2024 RK | Fertiges `ac` wird bereits bevorzugt. `total` 1141–1144 nimmt höchstes Set plus alle flachen Modify-Werte. | Formelbasierte Werte, überschreibende Set-Varianten und Bedingungen sind nicht vollständig modelliert. Nicht als generische Beacon-Berechnung bezeichnen. |
| 2024 Übungsbonus | `profOf` 1092–1096 ist für übliche nichtnegative HG-Werte und Brüche mit positivem Nenner plausibel. `floor` bei halber Übung plausibel. | Ungültiger HG, expliziter PB-Override und HG 0, 1/8, 4/5, 8/9, 30; `0` als gültiger berechneter Wert testen. |
| 2024 Rettungswürfe/Fertigkeiten | `sheet2024` 1150–1154, 1182–1183 rechnet aus Score + PB-Faktor. | Fertige `strength_mod`, Saving-Throw-/Skill-Felder abfragen, tatsächliche Aliasnamen je Bogen verifizieren; globale/individuelle Boni, andere Attributwahl, Expertise, passive Werte, nichtflache Formeln. |
| 2024 Angriff – besonderes Attribut | 1162: nur exakt passende englische Langform in `a.abilityBonus` wird verwendet, sonst bei Nahkampf STÄ, Fernkampf GES. | Finesse, Magie, explizite GES bei Nahkampf, besondere Attributwahl/Override, Groß-/Kleinschreibung und tatsächliche Struktur prüfen. |
| 2024 Zauberangriff | 1162–1166: wenn `Spell Attack` und kein fertiger Wert und keine bekannte Langform, wird Modifikator 0 angenommen. Das ist ein sicherer Fallback-Fehler für einen Zauber mit nichtzero Modifikator, sofern der Bogen in diesem Format liefert. | Fertigen Angriffswert bevorzugen; richtigen Zauberprofil-Modifikator nach Eltern-/Profil-ID lesen, nicht blind den allgemeinen Zauberbonus. Wenn nicht sicher: Wurf sperren und Originalbogen anbieten. |
| 2024 Schaden/SG | 1165–1174: `_bonus`, `_diceCount`, `diceSize`, `ability`, `saveFlat` werden vorausgesetzt; Schaden benutzt auch bei fertigem Trefferbonus den berechneten `usual`. | Fertige Schadensformeln und SG aus Bogen bevorzugen; Sonderwürfel, Zauberprofile, dynamische SG, mehrere Schadenszeilen, `saveFlat=0`, fehlende Werte. Keine angeblich vollständige Formel-Engine. |
| 2024 Zauber/Merkmale | `sheet2024` hat keine eigene Spell-Sektion; nur Attack/Action/Features. | Prüfen, ob relevante Zauber überhaupt in diesen Einträgen liegen. Einträge ohne Attack fehlen andernfalls. Kein vollständiges Zauberbuch zugesagt. |

**V1 – Nebel, Sichtlinien und unsichtbare Tokens (hoch, Plattformrisiko):** `isHidden` prüft nur Ebene/Seite. Ein Token auf `objects`, den Spieler wegen Fog/Lighting nicht sehen, kann trotzdem in der Leiste auftauchen, und offene Würfe bzw. Statussymbole können Informationen verraten. Die Mod-API-Sichtbarkeitssemantik ist nicht praktisch verifiziert. Nutzeranforderung „verdeckt“ daher ausdrücklich definieren: GM-Ebene + nicht zugewiesene Seite, oder auch dynamische individuelle Sicht. Wenn letzteres, keine Freigabe ohne nachweisbare Sichtbarkeit bzw. manuelle SL-Freigabe. Der Patch stellt keinen Schutz gegen Fog her.

**V2 – Beacon-Datenlast (mittel):** `sendFoes` 1206–1211 startet bis zu 20 Bogenabfragen, `sheet2024` 1160–1175 weitere parallele `getSheetItem`-Abfragen je Angriff; es gibt keine gemeinsame Parallelitätsbremse. Jeder Einzelaufruf hat in `readSheet` 1297–1310 einen Timeout, aber nicht die gesamte Bogenanforderung. Große Statblöcke können außerdem viele Journalpakete erzeugen, die Browser-Map ist auf acht offene Pakete begrenzt. Last in echter Sandbox ungemessen. Begrenzte Queue, gemeinsame in-flight-Promises, Fehleranzeige und Größenbudget testen.

**V3 – 2014/2024 Würfellogik:** `rollFoe` würfelt zwei W20 und benutzt immer den ersten für Treffer/Krit. Der zweite wird als Zusatzwert gezeigt, nicht als expliziter Vorteil/Nachteil behandelt. Vorteil/Nachteil, erweiterter Krit-Bereich und zusätzliche Krit-Schadensformeln sind nicht implementiert. Aktueller Text „Trifft“ bedeutet nur Angriffswert, kein Vergleich mit Ziel-RK. Bei der UI besser „Angriff“ und Normal/Vorteil/Nachteil anbieten, Schaden getrennt bzw. als Vorschau kennzeichnen. Das ist ein Funktions-/UX-Vorschlag, nicht automatisch ein Fehler gegenüber dem bisherigen Auftrag.

## 5. Ausgeführte Gegenproben

| Probe | Beobachtung im JavaScript-Isolat | Ergebnis |
|---|---|---|
| Getrennte Seiten, Rundenwechsel | `beforeRound:1`, `afterRound:2`, `extra:1`, sichtbare aktive Karte `p1` unverändert | F1 reproduziert |
| Gleichartiger manueller Marker | `chemical-bolt@2` → manuell `chemical-bolt@9,red` → `red` | F3 reproduziert |
| Spielersteuerung eines NPC | `bleeding-eye@2`, Spieler-FX Blind 2 | F11 beobachtet, gewünschte Geheimrolle offen |
| Offener Wurf eines NSC auf anderer Seite | Öffentliche Meldung `T5: Probe STÄ` | F2 reproduziert |
| Leerer Bogen | 2014 mit sechs `[10,0,0]` statt nicht lesbar | F7 reproduziert |

Die Originaldateien wurden bei der Ausführung nicht verändert. Die Timer-Attrappe führt keine zeitverzögerten Timeouts aus, weshalb diese Proben keine Aussagen über echte Latenz, Wiederholungen oder Netzwerklast zulassen. Keine UI-/Playwright-Probe ausgeführt.

## 6. Fehlende Regressionstests (zusätzlich zu Claudes Tests)

1. F1: zwei individuelle Seiten, unterschiedliche höchste Initiative, Timer an/aus, mehrere verdeckte Züge, Rückwärts, benutzerdefinierter Rundenmarker, Enthüllen während des Zugs und Seitenwechsel. Vergleiche komplette Spielerpayloads und Nachrichtenanzahl, nicht nur Runde. Bei einem ausschließlich sichtbaren Kampf normales Weiter unverändert.
2. F2/F4/F13: zwei Seiten, öffentlicher und geheimer NSC-Wurf, verdeckter Name, offline Spieler und Wiederanmeldung, mehrdeutiger Name, verzögerter Bogen mit Rollenwechsel; keine fremden Pakete/Schlüssel.
3. F3/F11: vorher vorhandenes gleiches Symbol, nachträglich manuell geänderte Zahl, Duplikate, Fremdmod, Neustart, Rollenwechsel, Markerbibliothek-Wechsel; `foeSecret` an/aus, kontrollierter NSC, verbündeter NPC, nicht sichtbare Ebene.
4. F6/F7: echte anonymisierte NPC-Attribut-Fixtures 2014 und Beacon-Store-Fixtures 2024, leere/nicht lesbare/malformed Daten, alter und neuer Feldname, explizite Nullwerte, native NSC-Zauber-Sektion und gemischte Grad-Sektionen.
5. 2024: Finesse-Nahkampf, gewähltes ungewöhnliches Attribut, Zauberangriff mit zwei Zauberprofilen, fertiger Bonus 0, Rettungsbonus-/SG-Override, dynamische Formeln, mehrere Schadenszeilen; erwartete Werte unabhängig direkt vom echten Bogen entnehmen, nicht aus derselben Fallback-Formel.
6. F8/F10/V2: 21/41 unterschiedliche NSC-Bögen; verzögerte, fehlende und in anderer Reihenfolge eintreffende Pakete, mehrere SL-Tabs, Änderung/Reorder nach Anzeige, Cache-Timeout, wieder lesbarer Bogen, großer Statblock und Lastprofil.
7. F9/F12: aktiver zweiter Oger, erster besiegt/verdeckt; Wurfziel eindeutig; TP-Eingabe bei Chat-Ausfall, kleines Fenster, lange Namen, Ausblenden/erneut öffnen, Entfernen aller Gegner während Porträt lädt, Rollenwechsel im selben Browser.
8. V1: echtes Jumpgate und Legacy: Spieler auf gleicher Seite aber unterschiedliche Sichtlinien/Fog, SL-Ebene und Spieler-Seitenzuweisung, Pin-Felder, Statusmarker-Bibliothek, echte Flüster-DOM-Struktur, komplette empfangene Daten statt nur sichtbarer UI. In Spielkopie prüfen.

## 7. Quellen für Feldprüfung (keine Laufzeitbestätigung)

- Q1: Roll20 Wiki, D&D 5E by Roll20 / NPC Attributes: https://wiki.roll20.net/D%26D_5E_by_Roll20/NPC_Attributes — NPC-Aktionen und `repeating_spell-npc`.
- Q2: Roll20 Wiki, D&D 5E by Roll20: https://wiki.roll20.net/D%26D_5E_by_Roll20 — Makros, Basis- und berechnete Attribute; ergänzend offizieller Help Center https://help.roll20.net/hc/en-us/articles/360037773573-D-D-5E-by-Roll20.
- Q3: offizieller Roll20 Help Center, How to Update Mod Scripts for D&D 2024/Beacon: https://help.roll20.net/hc/en-us/articles/30377793782423-How-to-Update-Mod-Scripts-for-D-D-2024-Beacon — asynchrones `getSheetItem`, max-Argument, Legacy-/Beacon-Zugriff.
- Q4: Roll20 Wiki, ScriptCards: https://wiki.roll20.net/Scriptcards — dokumentiert die ScriptCards-Adapter-Aliase, strukturierte Pfade und Attack-Typen. Aliase eines Drittanbieter-Mods sind nicht automatisch native Roll20-`getSheetItem`-Felder. Daher nicht als Bestätigung des 2024-Schemas behandeln.

## 8. Übergabe an Claude

Bitte zuerst F1/F2/F4/F7/F10/F13 prüfen. F3 und F6 sind überschaubare Korrekturen. Der separate Patch `GEGENPRUEFUNG_CHATGPT_VORSCHLAG.patch` enthält ausschließlich vorgeschlagene Teilkorrekturen P1 (Seitenfilter/Rollenprüfung bei Gegnerwürfen), P2 (exakte Markerübernahme), P3 (zusätzliche NPC-Zaubernamen) und P4 (Anfragen in 20er-Paketen). Er ist gegen c216bde gerichtet, nicht angewendet, kein Release. Die übrigen Punkte benötigen gezielte eigene Änderungen oder Entscheidungen. Bitte jeden Vorschlag prüfen, separat committen, Regressionstests ergänzen und vollständiges `npm test` ausführen. Echte Roll20-Tests und Nutzerfreigabe bleiben erforderlich. Kein Merge nach main. HANDOVER und TASKS entsprechend aktualisieren; Dokumente und vorhandene Spielstände erhalten.

Patch-Prüfstand: `git apply --stat` konnte die Patchdatei lesen (2 Dateien, 38 Einfügungen, 12 Löschungen). Alle sechs Ausgangsblöcke wurden separat gegen die unveränderten Dateien des Commits c216bde aus GitHub abgeglichen; alle waren exakt gleich. Kein `git apply --check` auf vollständigem Checkout und keine Ausführung der gepatchten Fassung. Versionsnummern sind bewusst unverändert, weil es sich ausschließlich um einen Review-Vorschlag handelt; bei Übernahme nach Projektregeln anheben.
