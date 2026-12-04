-- ============================================================
-- Date-Liste für Bianca — Supabase Live-Sync & Foto-Upload Setup
-- Kopiere dieses Skript in den Supabase SQL Editor und klicke "Run"
-- ============================================================

-- 1. Tabelle für alle Date-Ideen & Erinnerungen
create table if not exists public.dates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'Kulinarik',
  location text default '',
  budget text default '€€',
  notes text default '',
  vote_bianca boolean not null default false,
  vote_partner boolean not null default false,
  is_done boolean not null default false,
  done_date date,
  rating smallint check (rating is null or (rating >= 1 and rating <= 5)),
  photos jsonb not null default '[]'::jsonb,
  created_by text not null default 'bianca',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Automatisches updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists dates_set_updated_at on public.dates;
create trigger dates_set_updated_at
  before update on public.dates
  for each row
  execute function public.set_updated_at();

-- 3. Row Level Security aktivieren & Zugriff für die App erlauben
alter table public.dates enable row level security;

drop policy if exists "Public read dates" on public.dates;
create policy "Public read dates"
  on public.dates for select
  using (true);

drop policy if exists "Public insert dates" on public.dates;
create policy "Public insert dates"
  on public.dates for insert
  with check (true);

drop policy if exists "Public update dates" on public.dates;
create policy "Public update dates"
  on public.dates for update
  using (true)
  with check (true);

drop policy if exists "Public delete dates" on public.dates;
create policy "Public delete dates"
  on public.dates for delete
  using (true);

-- 4. Realtime Live-Sync für die Tabelle aktivieren
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'dates'
  ) then
    alter publication supabase_realtime add table public.dates;
  end if;
end $$;

-- 5. Storage Bucket für Date-Fotos anlegen (öffentlich lesbar)
insert into storage.buckets (id, name, public)
values ('date-photos', 'date-photos', true)
on conflict (id) do update set public = true;

-- Storage Policies für Upload, Lesen und Löschen
drop policy if exists "Public read date photos" on storage.objects;
create policy "Public read date photos"
  on storage.objects for select
  using (bucket_id = 'date-photos');

drop policy if exists "Public upload date photos" on storage.objects;
create policy "Public upload date photos"
  on storage.objects for insert
  with check (bucket_id = 'date-photos');

drop policy if exists "Public delete date photos" on storage.objects;
create policy "Public delete date photos"
  on storage.objects for delete
  using (bucket_id = 'date-photos');
