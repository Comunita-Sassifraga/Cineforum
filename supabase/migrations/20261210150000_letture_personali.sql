-- Letture personali: le tabelle sono chiuse, quindi la persona legge solo le
-- proprie righe attraverso queste funzioni.

create function public.mia_presenza(p_serata uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.presenze
    where utente_id = (select auth.uid()) and serata_id = p_serata
  )
$$;

create function public.mia_valutazione(p_serata uuid)
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  select voto from public.valutazioni
  where utente_id = (select auth.uid()) and serata_id = p_serata
$$;

create function public.mie_proposte()
returns table (titolo text, stato text)
language sql
stable
security definer
set search_path = ''
as $$
  select f.titolo, f.stato from public.film f
  where f.proposto_da = (select auth.uid())
  order by f.creato_il
$$;

revoke all on function public.mia_presenza(uuid) from public, anon;
revoke all on function public.mia_valutazione(uuid) from public, anon;
revoke all on function public.mie_proposte() from public, anon;
grant execute on function public.mia_presenza(uuid) to authenticated;
grant execute on function public.mia_valutazione(uuid) to authenticated;
grant execute on function public.mie_proposte() to authenticated;
