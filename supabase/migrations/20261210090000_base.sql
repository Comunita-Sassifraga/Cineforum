-- Base: privilegi di default, lingue, "oggi" in Europe/Rome.

-- Ogni tabella nasce chiusa: nessun permesso ad anon e authenticated, RLS
-- sempre attiva; ogni migration concede esattamente ciò che serve.
-- service_role mantiene i suoi permessi (chiave di backend).
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;

-- Lingue dell'interfaccia (spec: italiano, francese, inglese, spagnolo).
create type public.lingua as enum ('it', 'fr', 'en', 'es');

-- Oggi, sempre in Europe/Rome: un server in UTC è ancora al giorno prima fino
-- alle 02:00 ora legale.
create function public.oggi_roma()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Rome')::date
$$;
