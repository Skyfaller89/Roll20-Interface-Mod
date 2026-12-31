# Medien

## `icons/` – 185 Icons, je als SVG und PNG (256 × 256, durchsichtig)

`icons/<Set>/<SVG oder PNG>/<Bereich>/<Name>`

| Set | Stil |
|---|---|
| `A_Klar` | helle Linien |
| `B_Abenteuer` | weiße Silhouetten, **Standard** |
| `C_Juwel` | farbig |
| `D_Arkan` | leuchtend blaue Linien |
| `E_Siegel` | Silhouetten auf Medaillons |
| `F_Pergament` | Tinte auf Pergament |
| `Leiste` | vier Heiltränke und Ping |

Bereiche: `1_Werkzeuge` (11), `2_Ebenen` (5), `3_Seitenleiste` (7), `4_Ansicht` (7).

Das Interface benutzt die Icons aus dem Code. Wer hier eine Datei ändert, ändert das Interface **nicht**. Nach Änderungen im Code: `python3 medien/icons/export.py`. In `quellen/` liegen die ursprünglichen Entwürfe.

## `marker/` – `Animiert` ist WebM, `Fix` ist PNG

| Ordner | Inhalt |
|---|---|
| `aktuell_drehend_23-25/` | **Aktuell:** Lichtmarker mit langsamer Drehung |
| `01-16_Texturen/` | 16 Marker mit Texturen (Runengold, Frostkristall, Lava und weitere) |
| `17-22_Paare/` | sechs Paare für Spieler (blauweiß) und NPC (rot) |
| `23-25_Licht_kraeftig/` | erste, kräftige Lichtmarker |
| `23-25_Licht_dezent/` | dezente Lichtmarker, noch pulsierend |
| `quellen/` | Python-Skripte, mit denen die Marker erzeugt wurden |

## `bilder/` – Übersichten und Vorschauen

- `icons/`: alle Icons auf einen Blick
- `marker/`: Übersicht je Marker-Serie
- `oberflaeche/`: Bilder aus der Testumgebung, teils von älteren Versionen
