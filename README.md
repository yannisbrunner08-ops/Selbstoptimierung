# Selbstoptimierung

Persönlicher Planer: Tag, Woche, Routinen, Ziele, Journal und Überblick. Läuft als Home-Bildschirm-App (PWA) auf iPhone und PC.
Gestaltung nach Instagram-Reels (Dezember 2026). Grundsatz: Die App plant selbst, jede Einheit gehört zu einem Ziel. Eigene Einträge kommen dazu.

- `index.html` – Grundgerüst, Anmeldung, Mitteilungs-Fenster
- `app.js` – die ganze App (Daten, «Kopf leeren», Ansichten, Sync, Mitteilungen einschalten)
- `coach.js` – der Coach: sucht freie Zeit, plant jeden Tag, führt durch Training, Englisch, Fahrprüfung, Matura und Einkommen und passt sich an
- `cal.js` – liest Kalender-Dateien (.ics): Wiederholungen, Stundenplan mit Zwischenstunden, Prüfungen. Nachprüfungen zählen nicht
- `connect.js` – Verbindungen (iPhone-Kalender, schulNetz, Polar Flow), feste Termine und die Sonntagsabfrage
- `plans.js` – das Fachwissen dazu (Übungen, Aufgaben, Karten, Texte). Hier darf nie etwas Persönliches stehen
- `essay.js` – Aufsatz-Werkstatt: frei schreiben oder Foto, Übergabe an Claude zur Korrektur. Fotos bleiben auf dem Gerät
- `app.css` – Aussehen, fünf Stile (Hell als Standard, Glut, Aurora, Berge, Violett)
- `interview.js` – freiwillige Fragen (7 Kapitel) und kurze Abläufe wie der Wochenrückblick
- `fonts/` – Schriften, damit alles offline geht
- `manifest.webmanifest` – Name und Symbol für den Home-Bildschirm
- `sw.js` – speichert die App auf dem Gerät, damit sie auch offline startet
- `vendor/supabase.js` – Supabase-Bibliothek (Version 2.119.2) für Login und Sync
- `supabase/setup.sql` – legt die Tabelle für die Daten an (einmal im SQL Editor ausführen)
- `supabase/functions/push/index.ts` – Supabase-Funktion «push»: schickt Satz-Mitteilungen, Überraschungen und den strengen Antreiber
- `supabase/push-setup.sql` – Tabellen und 15-Minuten-Wecker für die Mitteilungen (einmal im SQL Editor ausführen, nach der Funktion)

## Verbindung zu den Mitteilungen
Die Server-Funktion «push» liest `days[datum].list`, `learn.plans` und `learn.wp`. `serverSnapshot()` in `app.js` füllt diese Felder
für heute und die nächsten 7 Tage. Dazu kommt `days[datum].tl`, der Tagesablauf für die Mitteilung am Morgen, und `learn.x.wo` (Woche steht schon).

Die Funktion holt auch die verbundenen Kalender (`action: 'cal'`) und Polar (`action: 'polar'`, Rückkehr der Anmeldung per GET).
Links, Schlüssel und Tokens liegen nur in der Tabelle `push_config` (`cal:<user>` mit `cals` als Liste und `school`, `polar:<user>`), die nur der Server lesen darf.

Bei jeder Änderung an `app.js`, `app.css`, `cal.js`, `connect.js`, `coach.js`, `plans.js`, `essay.js` oder `interview.js`: `?v=` in `index.html` und `sw.js` sowie `CACHE` in `sw.js` erhöhen.

## Persönlicher Stand
Der Stand (Kraft, Lauftempo, Ferien) liegt nur in den Daten unter `learn.x.cfg` und `learn.x.hol`. Er kommt über «Ziele › Code einfügen»
oder den Link-Teil `#plan=` in die App: Base64 von `{"v":1,"cfg":{"fit":{…},"auto":{…}},"hol":[["von","bis"]]}`.
Weitere Felder: `sched` (pro Wochentag `["von","bis","von","bis"]`, dazwischen Zwischenstunden), `fix` (feste Wochentermine), `ev` (einzelne Termine).
