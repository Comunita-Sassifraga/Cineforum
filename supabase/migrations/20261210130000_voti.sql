-- Voto sulle serate. L'orario del voto è SEMPRE quello del database: le
-- varianti `_a` che ricevono un orario servono ai test e al backend e non si
-- possono chiamare da una persona (altrimenti basterebbe passare un'ora
-- passata per votare a voto chiuso).

-- Rispecchia chiusuraVoto (lib/calendario.ts) e GIORNI_CHIUSURA_VOTO
-- (config/cineforum.ts): mezzanotte di Roma, 7 giorni di calendario prima.
create function public.chiusura_voto(p_data date)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select ((p_data - 7)::timestamp) at time zone 'Europe/Rome'
$$;

revoke all on function public.chiusura_voto(date) from public, anon;
grant execute on function public.chiusura_voto(date) to authenticated, service_role;

-- Esiti: 'ok', 'chiuso', 'serata_non_votabile', 'film_non_votabile'.
create function public.vota_serata_a(p_serata uuid, p_film uuid, p_adesso timestamptz)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_utente uuid := (select auth.uid());
  v_serata public.serate;
begin
  if v_utente is null then
    raise exception 'non_autorizzato';
  end if;

  select * into v_serata from public.serate where id = p_serata;
  if not found or not v_serata.votabile then
    return 'serata_non_votabile';
  end if;
  if p_adesso >= public.chiusura_voto(v_serata.data) then
    return 'chiuso';
  end if;
  if not exists (select 1 from public.film where id = p_film and stato = 'approvato') then
    return 'film_non_votabile';
  end if;

  insert into public.voti_serata (utente_id, serata_id, film_id)
  values (v_utente, p_serata, p_film)
  on conflict (utente_id, serata_id)
  do update set film_id = excluded.film_id, votato_il = now();
  return 'ok';
end
$$;

create function public.ritira_voto_a(p_serata uuid, p_adesso timestamptz)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_utente uuid := (select auth.uid());
  v_data date;
begin
  if v_utente is null then
    raise exception 'non_autorizzato';
  end if;
  select data into v_data from public.serate where id = p_serata;
  if not found then
    return 'serata_non_votabile';
  end if;
  if p_adesso >= public.chiusura_voto(v_data) then
    return 'chiuso';
  end if;
  delete from public.voti_serata where utente_id = v_utente and serata_id = p_serata;
  return 'ok';
end
$$;

revoke all on function public.vota_serata_a(uuid, uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.ritira_voto_a(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.vota_serata_a(uuid, uuid, timestamptz) to service_role;
grant execute on function public.ritira_voto_a(uuid, timestamptz) to service_role;

-- Le varianti che usano l'orologio del database: le sole che una persona chiama.
create function public.vota_serata(p_serata uuid, p_film uuid)
returns text
language sql
security definer
set search_path = ''
as $$
  select public.vota_serata_a(p_serata, p_film, now())
$$;

create function public.ritira_voto(p_serata uuid)
returns text
language sql
security definer
set search_path = ''
as $$
  select public.ritira_voto_a(p_serata, now())
$$;

-- Il proprio voto, e nessun altro.
create function public.mio_voto(p_serata uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select film_id from public.voti_serata
  where utente_id = (select auth.uid()) and serata_id = p_serata
$$;

revoke all on function public.vota_serata(uuid, uuid) from public, anon;
revoke all on function public.ritira_voto(uuid) from public, anon;
revoke all on function public.mio_voto(uuid) from public, anon;
grant execute on function public.vota_serata(uuid, uuid) to authenticated;
grant execute on function public.ritira_voto(uuid) to authenticated;
grant execute on function public.mio_voto(uuid) to authenticated;
