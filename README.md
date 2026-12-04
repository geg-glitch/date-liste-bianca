# Unsere Date-Liste — Für Bianca

Eine gemeinsame Date-Liste mit **Supabase Live-Sync**, **„Beide dafür“-Voting**, **Sternebewertung**, **Foto-Upload** und **Zufalls-Date**.

**Live-App:** https://geg-glitch.github.io/date-liste-bianca/

## Features

- **„Beide dafür“-Voting**: Bianca und du könnt unabhängig für jede Idee abstimmen — sobald beide zustimmen, wird das Date als Match hervorgehoben.
- **Sternebewertung & Erinnerungen**: Erlebte Dates abhaken, Datum festhalten und mit 1–5 Sternen bewerten.
- **Foto-Upload**: Fotos direkt vom Handy hochladen (automatische Komprimierung + Supabase Storage Bucket `date-photos` + Vollbild-Galerie).
- **Zufalls-Date**: Date-Roulette mit Filter nach „Alle offenen“, „Nur Beide dafür“ und Kategorie.
- **Live-Sync (Supabase)**: Echtzeit-Synchronisierung über Postgres Realtime + Einladungslink für Bianca (1 Klick, kein Abtippen der Zugangsdaten).

## Supabase Live-Sync in 3 Schritten einrichten

1. Kostenloses Projekt auf [supabase.com](https://supabase.com) anlegen.
2. Im **SQL Editor** das Skript aus [`supabase/schema.sql`](supabase/schema.sql) (oder direkt aus dem Sync-Menü der App) ausführen.
3. In der App oben rechts auf **„Lokal · Sync einrichten“** klicken, **Project URL** und **Anon Public Key** eintragen und verbinden. Danach über **„Einladungslink für Bianca kopieren“** den Link an Bianca senden.
