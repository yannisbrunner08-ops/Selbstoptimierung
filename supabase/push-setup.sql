-- Mitteilungen: einmal im Supabase SQL Editor ausführen (nachdem die Funktion "push" erstellt ist).

-- 1) Abos: welches Gerät bekommt Mitteilungen. Jeder sieht nur seine eigenen.
create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  sub jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
drop policy if exists "Eigene Abos lesen" on public.push_subs;
drop policy if exists "Eigene Abos anlegen" on public.push_subs;
drop policy if exists "Eigene Abos ändern" on public.push_subs;
drop policy if exists "Eigene Abos löschen" on public.push_subs;
create policy "Eigene Abos lesen" on public.push_subs for select to authenticated using ((select auth.uid()) = user_id);
create policy "Eigene Abos anlegen" on public.push_subs for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Eigene Abos ändern" on public.push_subs for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Eigene Abos löschen" on public.push_subs for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.push_subs to authenticated;

-- 2) Liste der schon geschickten Mitteilungen (damit nichts doppelt kommt). Nur der Server sieht sie.
create table if not exists public.push_log (
  user_id uuid not null references auth.users on delete cascade,
  slot text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, slot)
);
alter table public.push_log enable row level security;
revoke all on public.push_log from anon, authenticated;

-- 3) Geheime Einstellungen (Schlüssel). Nur der Server sieht sie.
create table if not exists public.push_config (k text primary key, v text not null);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;
insert into public.push_config (k, v) values ('cron', gen_random_uuid()::text) on conflict (k) do nothing;

-- 4) Wecker: alle 15 Minuten die Funktion "push" aufrufen.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
select cron.unschedule('selbst-push') where exists (select 1 from cron.job where jobname = 'selbst-push');
select cron.schedule('selbst-push', '*/15 * * * *', $$
  select net.http_post(
    url := 'https://rnwhtelkqzdiolamfqsc.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron', (select v from public.push_config where k = 'cron')),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000)
$$);

-- 5) Der Server (Funktion "push") braucht Zugriff auf diese Tabellen.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.push_subs, public.push_log, public.push_config to service_role;
grant select on public.app_state to service_role;
