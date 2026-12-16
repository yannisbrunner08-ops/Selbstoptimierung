# Selbstoptimierung

Persönliche App für Ziele, Tagesliste, Punkte, Streak und Manifestations-Sätze.
Läuft als Home-Bildschirm-App (PWA) auf iPhone und PC.

- `index.html` – die App
- `interview.js` – Interview (8 Kapitel), Abendfragen und Wochen-Check-in, eine Frage pro Bildschirm
- `manifest.webmanifest` – Name und Symbol für den Home-Bildschirm
- `sw.js` – speichert die App auf dem Gerät, damit sie auch offline startet
- `vendor/supabase.js` – Supabase-Bibliothek (Version 2.119.2) für Login und Sync
- `supabase/setup.sql` – legt die Tabelle für die Daten an (einmal im SQL Editor ausführen)
- `supabase/functions/push/index.ts` – Supabase-Funktion «push»: schickt Satz-Mitteilungen, Überraschungen und den strengen Antreiber
- `supabase/push-setup.sql` – Tabellen und 15-Minuten-Wecker für die Mitteilungen (einmal im SQL Editor ausführen, nach der Funktion)

## Wissen aus Büchern und Forschung (Dezember 2026)
- **Hauptziel mit Preis** (Think and Grow Rich): ein Ziel, Datum, was du dafür gibst. Kommt jeden Morgen als erste Mitteilung.
- **Wenn-dann-Plan pro Aufgabe** (Gollwitzer, Atomic Habits): Tippe auf eine Aufgabe. Mit Uhrzeit erinnert dich der Server genau dann.
- **2-Minuten-Version** (Atomic Habits): erscheint am Minimaltag statt der ganzen Aufgabe.
- **Nie zweimal verpassen** (Atomic Habits, Lally 2010): Warnung auf der Startseite und Mitteilung um 10:30.
- **Fokus-Block** (Deep Work) mit **40%-Regel** (Can't Hurt Me), gekoppelt an die Belastung.
- **Erfolgsglas** (Can't Hurt Me): erscheint in Mitteilungen, wenn du hinten bist.
- **Ehrlicher Spiegel** (Can't Hurt Me) im Sonntags-Check-in.
- **Kontrast-Mitteilung** (Oettingen, Huberman): kurz das Scheitern vorstellen, dann handeln.
- **Zufalls-Bonus** und **Identitäts-Stimmen** beim Abhaken (Huberman, Atomic Habits).
- **Morgen-Start** (Huberman, Think and Grow Rich): Hauptziel laut lesen, Motivation prüfen, Erfolg oder Scheitern vorstellen, **Nr. 1 des Tages** (+3 Bonus).
- **Du-Zuspruch** in Mitteilungen (Dolcos & Albarracín 2014), **frischer Start** am Montag und Monatsanfang (Dai, Milkman & Riis 2014), **Bettzeit-Mitteilung** 30 Min. vorher (Schlaf und Lernen), **Lern-Tipps** im Fokus-Block (Dunlosky; Ward 2017 zum Handy).
