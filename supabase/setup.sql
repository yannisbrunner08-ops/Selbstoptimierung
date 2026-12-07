-- Einmal im Supabase SQL Editor ausführen.
-- Eine Zeile pro Benutzer mit allen App-Daten. Jeder sieht nur seine eigene Zeile.
create table if not exists public.app_state (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.app_state enable row level security;

create policy "Eigene Daten lesen" on public.app_state
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Eigene Daten anlegen" on public.app_state
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Eigene Daten ändern" on public.app_state
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant select, insert, update on public.app_state to authenticated;
