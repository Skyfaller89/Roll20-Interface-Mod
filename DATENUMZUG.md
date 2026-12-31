# Umzug der echten Spieldaten von 7.0 auf die neue Fassung

Stand: 31.12.2026 · **Plan, noch nichts gebaut und nichts freigegeben** · Grundlage: M1 bis M6 in `GEGENPRUEFUNG_CHATGPT_6.md`

Journal, Beute, Kalender, Zustände und Marker liegen in `state.IniLeiste`. Der Praxistest T7 mit Testdaten zeigt nicht, ob genau diese Daten den Wechsel überstehen. Das ist eine eigene Voraussetzung für die Freigabe.

## Was schon geprüft ist, nur Nachbildung

Ein kleiner Beispielstand (öffentliche und geheime Notiz, Münzen, verdeckte Beute, Zustand mit Dauer, Kalender) wurde mit 7.0 angelegt, mit 8.5 gestartet und danach wieder mit 7.0. In beiden Richtungen und Tischarten blieben die Inhalte gleich, ohne Fehlermeldung. Für alle echten Daten ist das kein Beweis.

## Schritte

| Nr. | Schritt | Wer | Weiter nur, wenn |
|---|---|---|---|
| M1 | Spielabend beendet, alle offline. Kopie anlegen. In der Kopie nur nachsehen, ob Mods **und** Spieldaten mitkamen | Nutzer | Original bleibt auf 7.0 / 8.0 |
| M2 | Sicherung von `state.IniLeiste` aus dem Original in eine Datei beim Nutzer, mit Länge und Prüfsumme | Nutzer, Werkzeug von Claude | Sicherung vollständig |
| M3 | Kennungen vergleichen: Figuren, Seiten, Spieler und Handouts können in der Kopie andere Nummern haben | Claude, Nutzer | alles eindeutig zugeordnet oder bewusst ausgeklammert |
| M4 | Daten in eine Wegwerfkopie laden, zuerst mit 7.0 prüfen | Nutzer | Einträge, Münzen und Kalender stimmen |
| M5 | In der Kopie auf die neue Fassung wechseln, vorher und nachher vergleichen, mit Spielerkonto auf Geheimes prüfen | Nutzer | nichts fehlt, nichts Geheimes sichtbar |
| M6 | Rückweg in der Kopie üben: alte Skripte **und** gesicherte Daten | Nutzer | Stand wie vorher |

Erst danach wird über die echte Kampagne entschieden, mit frischer Sicherung.

## Regeln

- Keine Spieldaten in den Chat des Spiels, zu GitHub, in KI-Chats oder in Handouts.
- Nur `state.IniLeiste`, nie den Speicher anderer Mods.
- `clients`, `keys` und `objs` nicht in die Kopie übernehmen. `tidy()` und `clear()` räumen beim Start auf und könnten sonst Fremdes treffen.
- Jedes Speichern eines Mod-Skripts startet die Mods neu. Deshalb nie während eines Spiels.
- Die alten Skripte allein sind keine Sicherung der Daten.

## Offen, braucht die Zustimmung des Projektleiters

Für M2 bis M4 fehlt ein kleines, einmaliges Hilfsskript zum Sichern und Einspielen. Es wäre kein Teil von Interface Update und käme nicht in den Entwicklungszweig unter `src/`. Bringt die Kopie die Daten schon mit (M1), entfällt das Einspielen.
