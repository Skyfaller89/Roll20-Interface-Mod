# Bewertung von Claude zu GEGENPRUEFUNG_CHATGPT_6.md

Stand: 31.12.2026 · Geprüft: `69ff64b` (Mod 8.5, Browser-Skript 9.5) · Umgesetzt: **Browser-Skript 9.6, Mod bleibt 8.5** · nicht freigegeben

Alle vier Befunde habe ich selbst nachgestellt, alle treffen zu.

| Nr. | Urteil | Ursache | Änderung |
|---|---|---|---|
| L1 | bestätigt, **hoch** | Gescheiterte Notiz wurde vor den offenen Text gesetzt, die Sichtbarkeit neu vom Haken abgeleitet | Eine Notiz ist ein Ganzes aus Text, Sichtbarkeit, Markierung und Kennung. Sie wird nie mit anderem vermischt |
| L2 | bestätigt, mittel | Zuordnung allein über gleichen Text | Eine späte Bestätigung schließt nur genau diese Notiz, und nur, wenn Text und Haken unverändert sind |
| L3 | bestätigt, mittel | Zusammengeführter Text bekam eine neue Kennung | Mehrere gescheiterte Notizen folgen einzeln nacheinander, jede mit eigener Kennung |
| L4 | bestätigt, niedrig, **zurückgestellt** | Kennung als Zahl besteht die Prüfung in `initState`, der spätere Vergleich ist streng | keine. Nur mit künstlich beschädigten Daten erreichbar. Lösung bei nächster Gelegenheit: `typeof x[0] === 'string'` |

Geändert ist nur die Schnellnotiz (`saveJot`, `jotShow`, `openJot`, `jotSame`, `quickNote`). Sichtbar neu ist eine Zeile „Noch 2 Notizen ohne Bestätigung, sie folgen nach dieser.“

Zusätzlich beim Umbau berücksichtigt:

- **Markierung:** Ein unveränderter zweiter Versuch behält die gewählte Stelle. Vorher fragte das Skript neu danach, das wäre ein neuer Vorgang gewesen.
- **Überschreiben:** Ersetzt die SL eine zurückgekommene öffentliche Notiz ganz, ist der neue Text nicht von selbst öffentlich.

## Nachweis, nur Nachbildung

| Prüfung in `tests/overlay_speichern.py` | 9.5 | 9.6 |
|---|---|---|
| L1 geheime Notiz bleibt geheim | fällt durch | bestanden |
| L2 späte Bestätigung lässt fremde Entwürfe stehen | fällt durch | bestanden |
| L3 mehrere Notizen bleiben einzeln | fällt durch | bestanden |
| `npm test` vollständig | Exit 0 (damaliger Umfang) | Exit 0 |

- Gegen 9.5 fällt auch „K6 Editor“ durch, aber nur als Folge des offenen Notizfelds aus L3. Das ist kein eigener Befund.
- Die K6-Prüfung für mehrere verlorene Notizen erwartet sie jetzt nacheinander statt zusammen im Feld. Dass keine verloren geht, prüft sie weiterhin.
- Umstieg 7.0 → 8.5 und zurück mit Beispieldaten: Inhalte gleich, beide Tischarten (`DATENUMZUG.md`).
- Echtes Roll20: nicht geprüft.

## Grenzen

- Nicht bestätigte Notizen liegen nur im geöffneten Tab. Neu laden verwirft sie, wie bisher.
- Ändert jemand den Text nach verlorener Bestätigung, können zwei Einträge entstehen.
- Bei Beute gibt es nur ein Formular: Eine späte Bestätigung leert Felder, in denen noch genau derselbe Wert steht. Gebucht wird dadurch nichts doppelt.

## Zur Testanleitung

ChatGPT hat recht: Roll20 kann Mods inzwischen mitkopieren. Die Aussage „kopiert keine Skripte“ stammte aus alten Forenbeiträgen und ist berichtigt. Zu den Spieldaten sagt Roll20 nichts, das muss in der Kopie nachgesehen werden.
