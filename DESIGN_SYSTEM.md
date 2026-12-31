# Design-System

## Leitlinien

- **Spiel zuerst:** Die Karte bleibt frei. Bedienelemente liegen am Rand, Hinweise verschwinden von selbst.
- **Vorbilder:** Leiste wie Baldur's Gate 3, Journal, Pointer und Ping wie D&D Beyond. Vorbild heißt Stimmung, keine kopierten Grafiken.
- **Dezent vor auffällig:** Der Nutzer hat Marker schon einmal zurücknehmen lassen. Drehen statt Pulsieren.
- **Kurze deutsche Texte.** Jeder Knopf hat eine Beschriftung beim Überfahren und ein `aria-label`.

## Farben

| Farbe | Wert | Einsatz |
|---|---|---|
| Nachtblau | `#151f22` | Leiste, Fenster |
| Schiefer | `#33454f` | Flächen in Fenstern |
| Stahl | `#7d8c92` | Linien, Verzierung |
| Nebel | `#a9b8bd` | Nebentexte |
| Hellgrau | `#dfe3e4` | Rahmen der Figur am Zug |
| Elfenbein | `#fff1cf`, `#ecdcb2` | Zeichen und Papier in den Sets Siegel und Pergament |
| Weiß | `#ffffff` | Icons im Standard-Set „Abenteuer“ |
| Leder | `#4a2c17`, `#8a5a33` | Knöpfe der neuen Oberfläche |
| Gold | `#d9b45a`, `#f6c231` | Hervorhebung |
| Gegnerrot | `#8f1d1d` | Hintergrund bei Gegnern ohne Bild |
| Warnrot | `#e0414f` | Warnungen |
| Marker Spieler | `#a8dcff` | einfacher Ring ohne Marker-Bild |
| Marker NPC | `#ff2a2a` | einfacher Ring ohne Marker-Bild |

Pointer und Ping: Farbe des Spielers in Roll20, Ersatz `#e02b2b`.

## Schrift

- Zahlen, Runde, Hinweise: Georgia, fett, 15 bis 20 px
- Fenster und Formulare: `sans-serif`, 13 bis 14 px

## Leiste

| Maß | Wert |
|---|---|
| Porträt der Wartenden | 56 px |
| Figur am Zug | × 4/3, Wimpelform mit Spitze |
| Abstand | 3 px, neben der Figur am Zug 5 px |
| Verzierung je Seite | 214 px |
| Eigene Größe | 60 bis 150 %, Transparenz stufenlos 0 bis 100 % |

- Reihenfolge fest von hoch nach niedrig, die Hervorhebung wandert.
- Übergänge 0,25 bis 0,5 s. Dauerhafte Animationen vermeiden, sie kosten Leistung.
- Verletzungen: Das Porträt füllt sich von unten rot (ab ½, ab ¼, bei 0 TP). Besiegte sind grau mit ✕.
- Zustände: kleine Symbole mit Restrunden, höchstens drei, danach „+n“.

## Gegnerbögen

- Fenster 330 px breit, Standard 80 %, von 50 bis 120 % einstellbar. Startplatz links unter der Leiste, verschiebbar.
- Aufbau wie ein Wertekasten: Kopf mit Bild, Name, RK und Initiative, TP je Figur, Attribute, Eigenschaften, Aktionen. Überschriften in Gold.
- Würfelbare Werte sind Knöpfe mit goldenem Rand. Wer am Zug ist, hat einen hellen Rahmen.

## Icons

- Raster 32 × 32, SVG in Einzelpfaden, einzeln als SVG und PNG in `medien/icons/`. Maßgeblich ist `UI_ICONS` im Browser-Skript, `medien/icons/export.py` holt die Dateien daraus.
- Sechs Sets, je Bereich wählbar: A Klar (`k`), **B Abenteuer (`a`, Standard)**, C Juwel (`j`), D Arkan (`d`), E Siegel (`e`), F Pergament (`f`).
- Neue Funktion heißt: Icon in allen sechs Sets ergänzen und `export.py` neu ausführen.

## Marker

- WebM (VP9 mit Transparenz), 1024 × 1024, 24 Bilder/s, nahtlose Schleife von 7,5 s, eine Umdrehung pro Minute.
- Drei Formen (Lichtkranz, Strahlennova, Lichtwirbel), je in Blauweiß (Spieler), Rot (NPC) und Gold: `medien/marker/aktuell_drehend_23-25/`.
- Die Mitte bleibt frei. Standardgröße 1,5 × Token, folgt der Tokengröße.
- Erzeugt mit `medien/marker/quellen/art6.py` (Python mit numpy, OpenCV, scipy, dazu ffmpeg).

## Bedienung

| Taste | Wirkung (änderbar) |
|---|---|
| B | Pointer |
| X | Ping |
| J | Notiz |
| F8 | Ansicht wechseln |
| 2 × Umschalt+F8 | eigene Ansicht zurücksetzen (fest) |

Der Augen-Knopf blendet das Interface aus und wieder ein und lässt sich verschieben.
