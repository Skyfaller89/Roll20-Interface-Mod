# Sechste unabhängige Gegenprüfung – Mod 8.5 / Browser-Skript 9.5

Repository: `Skyfaller89/Roll20-Interface-Mod`  
Zweig: `entwicklung/mod-7.1-browser-8.1`  
Vergleich: `d6b5fae...69ff64b`  
Geprüfter Commit: `69ff64b07353eb941740c6106a0cfdf03bf04590`  
Status: nicht freigegeben; Feature-Freeze, T17; `main` geprüft: `53ea46718b3332d8b75a82618244e73865f35859`.

## 1. Entscheidungsempfehlung

Die K-Korrekturen sind weitgehend wirksam. Die sechs neuen Mod-Tests bestehen unabhängig nachgestellt jeweils auf beiden Tischarten; die vorherige Mod 8.4 scheitert an allen zwölf Ausführungen. Die Browser-Grundfälle der Entwurfskennung und einer verspäteten Bestätigung sind ebenfalls bestätigt. Eine weitere allgemeine Korrekturrunde ist nicht nötig. **Vor dem regulären Praxistest ist allerdings die Schnellnotiz-Verwaltung gezielt zu korrigieren (L1–L3).** L1 betrifft die Geheimhaltung, L2/L3 betreffen den Erhalt unabhängiger Eingaben und die eindeutige Wiederholung. Alle drei sind in der vollständigen Browser-Fassung 9.5 nachgestellt, nicht bloß theoretisch. Ein isolierter Techniktest mit ausschließlich erfundenen Daten darf parallel stattfinden, wenn die betroffenen Notizabläufe ausgespart werden. Keine Produktivfreigabe. Die übrigen Befunde halten den Praxistest nicht auf. Der Umstieg echter Daten ist eine eigene Freigabevoraussetzung.

Keine Codeänderungen, keine neuen Funktionen, kein Merge. Die Empfehlung ist kein neuer Entwicklungsauftrag; der Projektleiter entscheidet.

## 2. Integrität und Prüfgrundlage

Gelesen: HANDOVER.md, AGENTS.md (Feature-Freeze), REVIEW_CLAUDE_5.md einschließlich Umsetzung, TASKS.md, TESTANLEITUNG.md, Commit-Vergleich, aktuelle Mod und Browser-Quellen sowie neue Tests und deren Hilfsdateien. Zusätzlich das vom Nutzer übergebene `InterfaceUpdate-Testfassung.zip` vollständig inspiziert. ZIP-CRC-Prüfung mit `unzip -t` bestanden. Git-Blob-Hashes der enthaltenen Dateien stimmen mit den vom GitHub-Connector abgefragten Originalen überein:

| Datei | Git-Blob-SHA-1 | Quelle |
|---|---|---|
| InterfaceUpdate.js | b5a7539e4e76a28a012629a04e1b2a4b5ff58148 | 69ff64b |
| InterfaceUpdate-Overlay.user.js | 757829325156b59f0dc70e974760cbcbd9d6213c | 69ff64b |
| Zurueck-auf-7.0-8.0/InterfaceUpdate.js | 681855a92dd3ad4924035f8ea1f7c15d3f51e533 | main |
| Zurueck-auf-7.0-8.0/InterfaceUpdate-Overlay.user.js | 4cc3149f763a4a3398eece378a01d11fef35abb9 | main |

Die Testanleitung im HTML des ZIP enthält dieselben Prüfgruppen A–H und Hinweise wie die Markdown-Anleitung; inhaltlich verglichen, nicht als identischer Bytebestand behauptet. `node --check` auf beiden Testskripten: Exit 0. Kein vollständiger Checkout: GitHub-DNS im lokalen Container nicht verfügbar. Connector-Lesezugriff funktioniert.

## 3. K1–K7: Nachweis je Befund

Die sechs neuen Mod-Testfunktionen aus `tests/mod.sicherheit.test.js` (576 ff.) wurden unverändert aus dem Commit geladen und sowohl gegen die aktuelle Mod als auch gegen d6b5fae ausgeführt. Ausführung im angepassten JavaScript-Kontext mit originalem `tests/welt.js`, einfacher Assertion-Implementierung, simuliertem Date und Timern, Promise-Mikrotasks. Das ersetzt keine native Node-Test-Suite. Alle 12 neuen Tests gegen 8.5 bestanden, alle 12 gegen 8.4 fehlgeschlagen. Die Tests enthalten mehrere Einzelabläufe; gezählt werden hier die sechs Testfunktionen je Tischart, nicht jede Assertion.

| Befund | 8.4 | 8.5 | Beurteilung / Praxistest |
|---|---|---|---|
| K1 `addReceipt`, `doneTo`, `onJournal` (2145–2195) | 20 weitere Vorgänge: 10 statt 5 Gold | bestanden, auch Ablauf/Verdrängung, Neustart, alte Belege | Nachgestellt; normale Wiederholung abgesichert. L3 und L4 siehe unten. |
| K2 `forgetLost` (949, 2645–2657, 2732) | Konzentration nach ausdrücklichem Löschen wieder da | bestanden, einschließlich einzelner/aller Löschungen, neuer Konzentration und Rückwärtsgehen | Nachgestellt; kein Blocker. |
| K3 `keep`, `cleanFx`, `cleanStep`, `renewFx`, `initState` (42–114) | TypeError bei null | bestanden; gültige Einträge bleiben, Warnung einmal | Nachgestellt; kein Blocker. Unlesbare Dauer wird wie dokumentiert auf 0 gesetzt. |
| K4 `initState` (107–113), `onJournal` | ungültiger Beleg blockiert Speicherung | bestanden; gültiger Beleg bleibt, unklarer alter Vorgang abgelehnt | Nachgestellt; L4 betrifft anderen künstlichen Schaden. Kein Blocker für Testkopie. |
| K5 `silence`, `startAsk`, `nextAsk` (1579–1622) | alte Antwort führt zum dritten Aufruf | bestanden; alte Antwort lässt neuere Sperre stehen | Nachgestellt; bekannte J3-API-Grenze bleibt. Kein Blocker. |
| K6 `sendSafe`, `answered`, `saveJot` (1292–1408) | isoliert: zwei gleiche Aufrufe, nur eine Nachricht und erste Abschlussfunktion | Browser: zwei verschiedene Kennungen; späte Bestätigung schließt unveränderte Notiz; Wiederholung gleiche ID und w11 | Nachgestellt; Grundfunktion korrigiert, L1–L3 bleiben als Blocker. |
| K7 `sheetInfo` (394 ff.) | gelöschtes npc-Attribut: FX und Symbol sichtbar | bestanden für 2014/2024-Attrappen ohne Ereignis | Nachgestellt; reale Objekt-/Ereignissemantik offen. Kein Blocker, Bestandteil B1/B2. |

Browser-Prüfungen: Chromium/Playwright lokal verfügbar, Navigation zu Roll20-URL und localhost durch Browser-Richtlinie abgelehnt. Daher vollständiges unverändertes 9.5-Skript in einer lokalen `about:blank`-DOM-Nachbildung (`set_content`) ausgeführt; Schlüssel-/Modellpakete und Journalbestätigungen wurden simuliert, die Uhr mit Playwright vorgestellt. Das ist ein echter Browserlauf, kein echter Roll20-Test. Sechs unabhängige Abläufe: drei Grundfälle bestanden (identische unabhängige Notizen, späte Bestätigung unverändert, Retry-ID/Alter); drei Fehlerpfade L1–L3 reproduziert. Alter Browser 9.4 zusätzlich isolierter `sendSafe`-Vergleich: genau eine von zwei gleichlautenden Eingaben versandt, nur erster Callback erreicht. Die vier neuen Python-Browsertests im Repository wurden gelesen, nicht als vollständige unveränderte Suite ausgeführt. Claudes Aussage, dass „K6 Editor“ gegen 9.4 ebenfalls besteht, bleibt daher sein berichtetes Ergebnis; der Test deckt einen bestehenden Editorablauf ab, beweist alleine keine Regression. Die neuen Tests für Schnellnotiz/Spätbestätigung prüfen jeweils nur gleichartige Entwürfe bzw. dass der Text nach mehreren Fehlern irgendwo sichtbar bleibt; sie prüfen weder den ursprünglichen Empfängerkreis noch die Identität mehrerer fehlgeschlagener Vorgänge. Das erklärt die L-Befunde.

## 4. Neue Befunde mit Abnahmeeinstufung

### L1 – Geheime Schnellnotiz wird in öffentliche Notiz übernommen (hoch, nachgestellt, blockiert regulären Praxistest)

**Code:** Browser `saveJot`, `back`, `quickNote`, Zeilen 1372–1408, `sendSafe` 1292–1313. Die SL-Notiz wird mit `{k:'sl', x:...}` versendet. Bei fehlender Bestätigung schreibt `back(false)` den Text in das gemeinsame Eingabefeld zurück, ohne den ursprünglichen Sichtbarkeitswert und die Entwurfskennung wiederherzustellen. Ein bereits geöffneter Gruppenentwurf behält seine Checkbox für Spieler. Beim Speichern wird `o.k` neu daraus abgeleitet. Die Mod erhält dann einen gültigen öffentlichen Gruppenauftrag der SL; die ursprüngliche Geheimhaltung ist nicht mehr erkennbar.

Reproduktion im vollständigen 9.5-Skript:
1. Als SL Schnellnotiz `SL GEHEIM` schreiben; Checkbox „Für die Spieler sichtbar“ aus; absenden; Bestätigung auslassen.
2. Vor zehn Sekunden eine neue Schnellnotiz `öffentliche Notiz` beginnen; Checkbox an; nicht absenden.
3. Uhr um 10,5 s vorstellen. Feld enthält `SL GEHEIM\n\nöffentliche Notiz`, Checkbox weiterhin an.
4. Enter drücken. Tatsächlich gesendetes Paket: `{"k":"gr","x":"SL GEHEIM\n\nöffentliche Notiz","d":"2026-12-31"}` mit neuer ID und ohne Retry-Kennzeichen. Der Leakpfad bis zum ausgehenden öffentlichen Speichervorgang ist nachgewiesen; keine echten Geheimnisse genutzt, kein echter Spielerempfang getestet. Der gültige öffentliche Auftrag würde durch `addEntry` der Mod verarbeitet.

**Korrekturvorschlag:** Entwürfe als getrennte Objekte behandeln, einschließlich ID, Buch (`sl`/`gr`), Text, Markerwunsch und ggf. Position. Fehlgeschlagene Notiz nicht mit aktuellem Entwurf vermischen. Bei Wiederaufnahme dieselbe ursprüngliche Sichtbarkeit und Kennung, nicht neu vom aktuell sichtbaren Formular ableiten. Kein automatischer Wechsel SL→Gruppe. Test beide Richtungen, mehrere Ausfälle und verspätete Antworten. Dies ist eine Korrektur der bestehenden Speichersicherheit, keine neue Fachfunktion.

### L2 – Verspätete Bestätigung entfernt einen anderen Entwurf mit gleichem Text (mittel, nachgestellt, gemeinsam mit L1 vor Praxistest beheben)

**Code:** `saveJot.back(ok, late)` (1382 ff.). Entscheidet allein über String-Gleichheit bzw. Präfix, nicht anhand des tatsächlich angezeigten Entwurfs.

Reproduktion: SL-Notiz `gleich` abschicken, Bestätigung auslassen; nach Timeout steht Text wieder da. Escape, neue Notiz öffnen, Sichtbarkeit auf Gruppe setzen, Text `gleich` tippen; alte Bestätigung einspielen. Der neue Gruppenentwurf wird geleert und geschlossen (sichtbar false, Wert leer). Die Bestätigung gehört zur vorherigen geheimen Notiz. Es wird nicht zwischen den unterschiedlichen Empfängerkreisen unterschieden.

**Korrektur:** Nur den zugehörigen Entwurf anhand der Vorgangskennung und des Inhaltsstands schließen; fremde Eingaben und deren Sichtbarkeit niemals verändern. Auch das Entfernen eines Textpräfixes ist kein Identitätsnachweis.

### L3 – Zwei fehlgeschlagene unabhängige Notizen verlieren ihre getrennten Wiederholungskennungen (mittel, nachgestellt, gemeinsam mit L1 beheben)

**Code:** `saveJot.back(false)` (1389 ff.), `sendSafe`. Zwei Notizen `eins` und `zwei` mit je eigener ID abschicken, beide Bestätigungen auslassen, 10,5 s verstreichen lassen. Feld enthält `zwei\n\neins`. Erneutes Speichern erzeugt **eine dritte neue Kennung ohne w-Alter**, anstatt die beiden ursprünglichen Vorgänge zu wiederholen. Falls einer oder beide schon gespeichert waren, kann der neue zusammengeführte Eintrag zusätzliche Kopien erzeugen. Das Auftreten der neuen Kennung und der zusammengeführten Nutzlast ist nachgestellt, die doppelte Buchung in einer echten Kampagne ist nicht beobachtet. Dieser Fall unterscheidet sich von der dokumentierten Grenze bei absichtlich geändertem Text: hier verändert das Skript die Eingabe automatisch.

**Korrektur:** Mehrere offene/fehlgeschlagene Entwürfe getrennt halten und mit ihrer eigenen ID wiederholen; keine automatische Zusammenführung. UI minimal halten. Regression: zwei verlorene Bestätigungen, beide Entwürfe unverändert einzeln wiederholen, pro Entwurf exakt ein Eintrag, auch bei spät eintreffenden Bestätigungen.

### L4 – Numerische beschädigte Belegkennung wird nicht erkannt (niedrig, nur künstlich beschädigter Zustand, nachgestellt; kein Praxistestblocker)

**Code:** `initState` 109–112. Die Prüfung `/^\w{1,12}$/.test(x[0])` konvertiert Zahlen implizit in Strings, der spätere Vergleich in `onJournal` (2179) ist dagegen streng. Gespeicherten gültigen Beleg für ID `"123"` (5 Gold) im künstlichen JSON zu Zahl `123` ändern; Neustart 8.5, denselben Auftrag mit `w30` wiederholen. Beide Tischarten: 10 Gold, `doneTo` fehlt, Belege enthalten Zahl und String. Kein Hinweis, dass Roll20 oder 8.4 derartige Daten erzeugen. Bei späterer ohnehin beauftragter Pflege `typeof x[0] === 'string'` hinzufügen, ungültigen Beleg samt konservativem Wasserzeichen behandeln. Nicht allein deswegen neue Korrekturrunde starten.

### Weitere abgeleitete Grenzen – keine Blocker

- K1: 300 Belege pro Spieler; die Ein-Stunden-Bereinigung läuft beim Hinzufügen eines Belegs, nicht kontinuierlich. Ältere weiterhin vorhandene Belege werden korrekt als bereits verarbeitet bestätigt. Ablehnung bei `doneTo` ist vorsichtig; nach Verlust des Belegs muss der Spieler Bestand prüfen. Die dokumentierte bewusste Änderung eines Entwurfs nach verlorener Bestätigung bleibt eine Grenze. Der Retry-Alterswert stammt vom Browser; starke Uhrsprünge und mehrteilige Wiederholungen mit unterschiedlichem Alterskennzeichen sind nicht separat geprüft. Keine belastbare Aussage über reale Zustellreihenfolgen.
- K5/J3: Nicht abbrechbare Abfragen und das Ausbuchen nach 60 s bleiben dokumentiert. Keine Aussage über die reale Last von Beacon. Keine Architekturänderung empfohlen.
- K7: Hinzukommende Rollenattribute ohne Ereignis bleiben bis zur Cache-Erneuerung unentdeckt (dokumentiert). Echte Feldnamen, Default-Werte und Ereignisse in 2014/2024 testen, keine zusätzlichen Vermutungen in den Code übernehmen.
- F5 teilweise offen; Herkunft technischer Chatnachrichten im echten Spiel untersuchen. V1 und Feature-Freeze unverändert; T2/V3 keine neuen Funktionen.

## 5. TESTANLEITUNG.md: Bewertung und Ergänzungsvorschläge

Die Gruppen A–H decken die wesentlichen Benutzerabläufe gut ab. Der ZIP-Hinweis auf die globale Tampermonkey-Installation ist wichtig. Folgende Ergänzungen sollten vor dem Test eingearbeitet werden (auch in der HTML-Fassung):

| Stelle | Ergänzung |
|---|---|
| Aufbau | Roll20 hat laut aktuellem Hilfezentrum eine Option zum Kopieren von Mods eingeführt. Nicht pauschal behaupten, dass Skripte nie kopiert werden. In der Testkopie prüfen, welche Mods tatsächlich vorhanden sind, ggf. alte Fassung deaktivieren/ersetzen, keine parallelen Interface-Mods. Ob state kopiert wird, separat feststellen, nicht aus Skriptkopie ableiten. Seiten, Journal, Spieler und passende Bogenversionen auswählen; Kopie eindeutig benennen. |
| Vorher / Rückkehr | Eigenes Browserprofil mit separater Tampermonkey-Installation für Tests bevorzugen. Alle Mitspieler informieren, 9.5 nicht in der Originalkampagne nutzen. Beide Versionen und Browserprofil notieren. Rückkehrskripte sind kein Backup der Kampagnendaten. |
| B1/B2/B3/E1 | Auch von einem Spieler gesteuerten NSC prüfen; Freigabe/Widerruf je Token, bei zwei Tokens desselben Bogens; Konzentration und Chat bei nicht freigegebenem NSC. |
| C1/C3 | Aktive Figur mit zwei Zuständen, davon einer mit 1 Runde; versteckter Folgetoken, vor/zurück, Zustandsreihenfolge, Marker und Timer stabil; getrennte Seiten und Wechsel. Nebel/Sichtlinien gemäß Nutzerentscheidung nicht als verdeckt behandeln. |
| D4 | 2014 und 2024 je einen Angriffsbonus ändern und Reihenfolge ändern, sofort würfeln. Erwartung: nie falscher Wert; bei erkannter Änderung zunächst aktualisieren. |
| E3 | Auch explizites „alle Zustände löschen“, ohne zuvor neue Konzentration zu setzen. |
| F3/G1/G2 | Unterschiedliche Sichtbarkeit mehrerer Schnellnotizen, verspätete/fehlende Bestätigung, wiederholte Notizen nicht zusammenführen. Normaler Verbindungsabbruch und Verlust der Bestätigung getrennt: offline vor dem Senden kann nur den Nichtempfang beweisen. Ausgangsbestand und ID/Text dokumentieren, nach Wiederverbindung ohne F5 und dann unverändert erneut senden; erst nach Bestätigung Bestand vergleichen. F4/G2 auch Gegenstände und zwei Tabs. Keine realen geheimen Notizen als Testdaten. |
| G3 | Gleiche Anzeigenamen provozieren, anschließend trennen; Modell und Journal wieder da, keine fremden Daten. |
| H4 | Browserprofil, Tischart, Anzahl Spieler/Tokens, Mod-/Browser-Version, messbare Leerlaufwerte (Task-Manager/DevTools) und subjektive Verzögerungen getrennt protokollieren. |
| Abschluss | Neustart der Mod in der Kopie mit angelegtem Testjournal/Beute/Kalender; Daten erhalten, keine Duplikate. Zusätzlicher Migrationstest M1–M6 (siehe unten). Abbruch bei Geheimnisverrat oder Doppelbuchung. |

## 6. Migration 7.0 → 8.5 mit echten Spieldaten vor Freigabe

### Eigene Nachbildung

Mit der auf main verifizierten Mod 7.0 in `tests/welt.js` je Tischart einen Beispielstand aufgebaut: öffentliche Notiz `Public`, geheime SL-Notiz `Secret`, 17 Gold, 2 Ring, 1 verdecktes Stück `Hidden`, Blind 2 auf einem Token. Kalender und Marker als Testwerte gesetzt. Den JSON-Stand serialisiert und die Mod 8.5 in einer neuen nachgebildeten Welt mit denselben Objekt-IDs gestartet. In beiden Tischarten: beide Einträge, 17 Gold, beide Gegenstände und Zustand vorhanden; öffentliche Nummern ergänzt, geheime Einträge ohne öffentliche Nummer; Kalender-/Markereinstellungen vorhanden (Wetterberechnung ergänzte einen Wert); keine Fehlerlogs; geprüfte Journalpakete an Spieler enthalten weder `Secret` noch `Hidden`. Das ist eine kleine Auswahl, kein Beweis für alle realen Daten oder Objektzuordnungen.

### Sichere Vorgehensweise (Vorschlag, noch nicht implementiert)

Zwei Testarten trennen: T7 auf einer Spielkopie mit Testdaten für Bedienung/Kompatibilität; M1–M6 für die tatsächliche Datenmigration. Keine Änderung der laufenden Kampagne auf 8.5 zum bloßen Testen. Keine Daten in öffentliche Chats, GitHub, KI-Chats oder ungeschützte Handouts exportieren. Keinen kompletten `state` anderer Mods exportieren.

1. **M1: Inventar und Kopie.** Spielabend beendet, alle Spieler offline, laufende Kämpfe und Journaländerungen abgeschlossen. Original auf 7.0/8.0 belassen. Im Roll20-Kopierdialog prüfen, welche Mods, Seiten, Charaktere, Spieler/Handouts und ggf. Zustand tatsächlich übernommen werden. Kopie eindeutig als Migrationstest markieren, zunächst ohne Mitspieler. In der Kopie mit einem nur lesenden, separat geprüften Diagnosewerkzeug feststellen, ob `state.IniLeiste` existiert, Anzahl/IDs und Hash vergleichen. Nicht zuerst 8.5 starten und danach erst den alten Stand suchen.
2. **M2: Unveränderliches Backup.** Falls der Zustand nicht kopiert wurde: nach separater Beauftragung ein minimales einmaliges, nur lesendes Exportwerkzeug für die SL erstellen. `JSON.stringify(state.IniLeiste)` bzw. geprüfte serialisierte Daten lokal über Mod Output Console in kontrollierten, nummerierten Abschnitten sichern; Zugriff nur Spielersteller/SL. Keine Chatnachrichten, keine öffentliche Datei. Export auf Vollständigkeit, Länge und SHA-256 prüfen; Originaldatei lokal verschlüsselt aufbewahren. Zusätzlich Inventar von verwendeten Objektkennungen und Typen sowie die alte Skriptversion sichern. Ein Mod-Speichern startet die Sandbox neu (Roll20-Doku); daher nur außerhalb des Spiels nach ausdrücklicher Freigabe, nicht als risikofreier laufender Eingriff verkaufen. Wenn sicherer Export nicht möglich ist, M2 abbrechen statt live aktualisieren.
3. **M3: Zuordnung prüfen.** Objekt-IDs des Originals und der Kopie sind nicht garantiert identisch. Token-, Seiten-, Charakter-, Spieler-, Handout- und Pin-Bezüge prüfen, u. a. `effects`, `roles`, `ds`, `acts`, `reinf`, `portraits`, `inits`, `journal.books`, Journal-Pin/Seiten-/Autorverweise, Beute-Buch und Marker. Nur eindeutig zuordnen (Typ, Name, Kontext, ggf. Positionsdaten; keine reine Namensheuristik). Fehlende oder mehrdeutige Zuordnung melden und Test stoppen bzw. ausdrücklich dokumentiert ausklammern. `clients`, `keys` und erzeugte Laufzeitobjekt-IDs (`objs`) in der Testkopie nicht blind übernehmen; neue Schlüssel/Clients bilden, keine fremden Objekte löschen. Unverändertes Roh-Backup separat behalten. `tidy()` und `clear()` laufen bereits beim Start und können bei falschen IDs Zustand oder Objekte entfernen.
4. **M4: Import nur in Wegwerfkopie.** Separat geprüfter, einmaliger Import mit expliziter Prüfung der Zielkampagnen-ID, Bestätigung der SL und Vorschau (Anzahl, Typen, Zuordnungen); ausschließlich `state.IniLeiste` schreiben, andere Mods unberührt lassen. Keine automatische Produktivmigration oder Veröffentlichung. Zunächst 7.0 mit importiertem Zustand prüfen: Journal- und Beuteeinträge, Summen, Kalender, Marker, Pins und Benutzerrechte. Bei Abweichung keine Migration durchführen. Die vorgeschlagene Export/Import-Hilfe ist kein Bestandteil dieses Review-Auftrags und braucht Freigabe; keine neue reguläre Interface-Funktion.
5. **M5: Upgrade in Kopie.** Vorher dort erneut Backup/Prüfsummen erzeugen. Mod 8.5 (oder gezielt korrigierter Nachfolger) und zugehöriges Browser-Skript im Testprofil gemeinsam installieren. Vorher/nachher Feldwerte, Inhalte, stabile interne IDs und zulässige Schemaergänzungen vergleichen; Geheimhaltung mit Testkonto prüfen, neue Einträge und Beute speichern, erneut starten und Rückwärtsgehen/Marker prüfen. Geheimnisse ausschließlich lokal durch SL vergleichen. Ergebnis pro Feldgruppe als unverändert / erwartete Migration / Verlust / nicht geprüft protokollieren. Keine unerwarteten Verluste oder geheimen Pakete akzeptieren.
6. **M6: Wiederherstellung erproben.** In der Kopie testen, dass ein Rollback auf alte Skripte **und** den zugehörigen gesicherten alten Zustand funktioniert. Ein reiner Skriptaustausch stellt den migrierten Zustand nicht wieder her; ein Roll20-Game-Rollback ist kein verifizierter Mod-State-Backupmechanismus und kann andere Daten zurücksetzen. Erst nach bestandener Wiederherstellung und T7 produktive Aktualisierung in Wartungsfenster erwägen, mit frischem Backup und Stoppkriterien. Kein tatsächlicher Eingriff durch ChatGPT vorgenommen.

Quellen zur Plattformprüfung (Roll20 Help Center):
- [VTT Quality of Life & Feature Improvements – Kopieren von Mods](https://help.roll20.net/hc/en-us/articles/25289127045143-VTT-Quality-of-Life-Feature-Improvements): offizielle Ankündigung der Skriptkopieroption; keine Zusage über `state` daraus ableitbar.
- [Mod Scripts: Objects – persistenter state](https://help.roll20.net/hc/en-us/articles/360037772793-Mod-Scripts-Objects): Zustand bleibt zwischen Sandbox-Ausführungen erhalten und wird nicht an Spielercomputer übertragen.
- [Mod Scripts: Advanced Use Guide – Sandbox-Neustart bei Änderungen](https://help.roll20.net/hc/en-us/articles/360037772773-Mod-Scripts-Advanced-Use-Guide).
- [Spielmanagement – Kopie und Rollback](https://help.roll20.net/hc/de/articles/360039715753-Spielmanagement). Deutschsprachige Kopierbeschreibung kann gegenüber neueren Features zurückliegen. Mod-State-Kopie nicht selbst in Roll20 überprüft.

## 7. Tatsächlich ausgeführt / Grenzen

- Original-ZIP und GitHub-Blob-Hashes einschließlich main-Rückkehrversionen geprüft; `node --check` beider Testskripte bestanden.
- 24 Ausführungen der sechs neuen Mod-Testfunktionen: 12 bestanden (8.5), 12 erwartungsgemäß fehlgeschlagen (8.4), beide Tischarten. Angepasster JS-Kontext, keine native vollständige Testsuite.
- 6 gezielte vollständige Browser-Skript-Abläufe unter lokalem Chromium/Playwright (3 Grundfälle bestätigt, L1–L3 reproduziert); 1 isolierte alte Browser-Funktionsprobe K6. Kein Zugriff auf echten Roll20-Tisch. Vollständige Browser-Suite nicht ausgeführt; Navigation zur vorgesehenen Test-URL durch lokale Browser-Richtlinie blockiert, daher DOM-Nachbildung via set_content.
- 2 synthetische Mod-Migrationsproben 7.0→8.5 und 2 Proben L4, je Jumpgate/Legacy.
- Claudes `npm test` Exit 0, 66 Sicherheitsprüfungen je Tischart, vier neue Browserprüfungen, davon drei gegen alte Fassung fehlgeschlagen: berichtet, nicht als eigener vollständiger Lauf ausgegeben. Kein eigenes vollständiges npm test/Lint/Audit; Checkout durch DNS verhindert. Keine echten Bögen, keine echten Spieldaten, keine reale Lastmessung.
- Keine Quellcodeänderung oder Merge. `main` und Entwicklungszweig vor Übergabe abgefragt und unverändert. Dokumentationsablage auf GitHub separat versucht, siehe Übergabeantwort. Keine Berechtigung erzwungen.

## 8. Nächster Schritt für Claude (nur nach Projektleiterfreigabe)

L1–L3 als eng begrenzten gemeinsamen Fehler der Schnellnotiz-Entwurfszuordnung behandeln. Tests vorher/nachher, vollständiges npm test, keine neuen Funktionen. L4 als nicht blockierenden Sonderfall dokumentieren (optional kleine Validierung bei ohnehin beauftragter Änderung). TESTANLEITUNG.md/HTML ergänzen. Danach keine weitere breite Review-Runde, sondern T7; M1–M6 als getrennten, gesondert zu genehmigenden Migrationsplan vorbereiten. Feature-Freeze und state.IniLeiste erhalten. Kein Merge oder Produktiveinsatz ohne Freigabe.
