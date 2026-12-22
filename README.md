# Selbstoptimierung

Persönlicher Planer: Tag, Woche, Routinen, Ziele, Journal und Überblick. Läuft als Home-Bildschirm-App (PWA) auf iPhone und PC.
Gestaltung nach den Instagram-Reels von Yannis (Dezember 2026). Grundsatz: In der App steht nur, was er selbst eingetragen oder ausgewählt hat.

- `index.html` – Grundgerüst, Anmeldung, Mitteilungs-Fenster
- `app.js` – die ganze App (Daten, «Kopf leeren», Ansichten, Sync, Mitteilungen einschalten)
- `app.css` – Aussehen, fünf Stile (Glut, Aurora, Berge, Violett, Hell)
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
für heute und die nächsten 7 Tage. Darum musste die Funktion für Version 2.0 nicht neu eingerichtet werden.

Bei jeder Änderung an `app.js`, `app.css` oder `interview.js`: `?v=` in `index.html` und `sw.js` sowie `CACHE` in `sw.js` erhöhen.
