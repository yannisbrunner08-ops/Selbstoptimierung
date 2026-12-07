# Selbstoptimierung

Persönliche App für Ziele, Tagesliste, Punkte, Streak und Manifestations-Sätze.
Läuft als Home-Bildschirm-App (PWA) auf iPhone und PC.

- `index.html` – die App
- `manifest.webmanifest` – Name und Symbol für den Home-Bildschirm
- `sw.js` – speichert die App auf dem Gerät, damit sie auch offline startet
- `vendor/supabase.js` – Supabase-Bibliothek (Version 2.119.2) für Login und Sync
- `supabase/setup.sql` – legt die Tabelle für die Daten an (einmal im SQL Editor ausführen)
