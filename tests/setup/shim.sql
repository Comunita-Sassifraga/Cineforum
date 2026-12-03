-- Shim minimale di Supabase per i test in locale senza Docker (ruling R1).
-- Riproduce soltanto ciò che le migration usano: i tre ruoli, lo schema `auth`
-- con `auth.users` e `auth.uid()`. Non sostituisce `supabase start`.

do $$
begin
  if not exists (select from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
end
$$;

drop schema if exists public cascade;
drop schema if exists auth cascade;
create schema public;
create schema auth;

grant usage on schema public to anon, authenticated, service_role;
grant usage on schema auth to anon, authenticated, service_role;

-- Come Supabase: service_role riceve tutto di default, anon/authenticated no
-- (le migration li revocano comunque esplicitamente).
alter default privileges for role postgres in schema public grant all on tables to service_role;
alter default privileges for role postgres in schema public grant all on sequences to service_role;
alter default privileges for role postgres in schema public grant execute on functions to anon, authenticated, service_role;

create table auth.users (
  id                 uuid primary key default gen_random_uuid(),
  email              text unique,
  email_confirmed_at timestamptz,
  created_at         timestamptz not null default now()
);

create function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

grant select on auth.users to service_role;
