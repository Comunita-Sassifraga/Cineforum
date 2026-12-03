-- Codice di presenza e valutazioni.
-- Queste funzioni ricevono l'identità (e l'orario) come parametri e sono
-- riservate al backend (service_role): le chiamano le azioni del server dopo
-- aver verificato la sessione. Una persona non può chiamarle direttamente.
-- Per questo `valuta_film` può ricevere il film dal programma, che si calcola
-- in TypeScript (lib/voto/programma.ts).

-- Tentativi sbagliati di inserire il codice: chi, quando. Si cancella dopo un'ora.
create table public.tentativi_codice (
  utente_id    uuid not null references public.utenti (id) on delete cascade,
  tentato_il   timestamptz not null
);
create index tentativi_codice_utente on public.tentativi_codice (utente_id, tentato_il);
alter table public.tentativi_codice enable row level security;

-- Alfabeto senza 0 O 1 I L, per non confondersi leggendo il codice in sala.
create function public.genera_codice_presenza(p_amministratore uuid, p_serata uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_codice text;
  v_byte   bytea;
  v_i      integer;
begin
  if not exists (select 1 from public.amministratori where utente_id = p_amministratore) then
    raise exception 'non_autorizzato';
  end if;
  if not exists (select 1 from public.serate where id = p_serata) then
    raise exception 'non_trovato';
  end if;

  select codice into v_codice from public.codici_presenza where serata_id = p_serata;
  if found then
    return v_codice;
  end if;

  -- Byte casuali dalla sorgente sicura di gen_random_uuid().
  v_byte := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  v_codice := '';
  for v_i in 0..5 loop
    v_codice := v_codice || substr(v_alfabeto, (get_byte(v_byte, v_i) % 31) + 1, 1);
  end loop;

  insert into public.codici_presenza (serata_id, codice) values (p_serata, v_codice)
  on conflict (serata_id) do nothing;
  select codice into v_codice from public.codici_presenza where serata_id = p_serata;
  return v_codice;
end
$$;

-- Esiti: 'ok', 'codice_errato', 'fuori_orario', 'troppi_tentativi'.
-- Rispecchia finestraCodice (lib/calendario.ts) e MAX_TENTATIVI_CODICE_ORA
-- (config/limits.ts): dall'ora d'inizio (o dalla mezzanotte) a fine giornata, ora di Roma.
create function public.inserisci_codice(
  p_utente uuid, p_serata uuid, p_codice text, p_adesso timestamptz
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_serata  public.serate;
  v_codice  text;
  v_da      timestamptz;
  v_fine    timestamptz;
  v_inserito text := upper(regexp_replace(coalesce(p_codice, ''), '[\s-]', '', 'g'));
begin
  select * into v_serata from public.serate where id = p_serata;
  if not found then
    return 'codice_errato';
  end if;

  delete from public.tentativi_codice where tentato_il < p_adesso - interval '1 hour';
  if (select count(*) from public.tentativi_codice
      where utente_id = p_utente and tentato_il > p_adesso - interval '1 hour') >= 5 then
    return 'troppi_tentativi';
  end if;

  v_da := (v_serata.data::timestamp + coalesce(v_serata.ora_inizio, time '00:00')) at time zone 'Europe/Rome';
  v_fine := ((v_serata.data + 1)::timestamp) at time zone 'Europe/Rome';
  if p_adesso < v_da or p_adesso >= v_fine then
    return 'fuori_orario';
  end if;

  select codice into v_codice from public.codici_presenza where serata_id = p_serata;
  if v_codice is null or v_codice <> v_inserito then
    insert into public.tentativi_codice (utente_id, tentato_il) values (p_utente, p_adesso);
    return 'codice_errato';
  end if;

  insert into public.presenze (utente_id, serata_id) values (p_utente, p_serata)
  on conflict do nothing;
  return 'ok';
end
$$;

-- Esiti: 'ok', 'non_presente', 'voto_non_valido', 'chiusa', 'senza_film'.
-- Rispecchia fineModificaValutazione (lib/calendario.ts) e GIORNI_MODIFICA_VALUTAZIONE
-- (config/cineforum.ts): la mezzanotte di Roma dopo il settimo giorno dalla serata.
-- Cambiando il voto resta il film della prima valutazione.
create function public.valuta_film(
  p_utente uuid, p_serata uuid, p_film uuid, p_voto numeric, p_adesso timestamptz
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_data date;
begin
  select data into v_data from public.serate where id = p_serata;
  if not found or not exists (
    select 1 from public.presenze where utente_id = p_utente and serata_id = p_serata
  ) then
    return 'non_presente';
  end if;
  if p_voto is null or p_voto = 'NaN'::numeric or p_voto <> trunc(p_voto) or p_voto not between 1 and 10 then
    return 'voto_non_valido';
  end if;
  if p_adesso >= ((v_data + 8)::timestamp) at time zone 'Europe/Rome' then
    return 'chiusa';
  end if;
  if p_film is null or not exists (select 1 from public.film where id = p_film) then
    return 'senza_film';
  end if;

  insert into public.valutazioni (utente_id, serata_id, film_id, voto, valutata_il)
  values (p_utente, p_serata, p_film, p_voto::smallint, p_adesso)
  on conflict (utente_id, serata_id)
  do update set voto = excluded.voto, valutata_il = excluded.valutata_il;
  return 'ok';
end
$$;

revoke all on function public.genera_codice_presenza(uuid, uuid) from public, anon, authenticated;
revoke all on function public.inserisci_codice(uuid, uuid, text, timestamptz) from public, anon, authenticated;
revoke all on function public.valuta_film(uuid, uuid, uuid, numeric, timestamptz) from public, anon, authenticated;
grant execute on function public.genera_codice_presenza(uuid, uuid) to service_role;
grant execute on function public.inserisci_codice(uuid, uuid, text, timestamptz) to service_role;
grant execute on function public.valuta_film(uuid, uuid, uuid, numeric, timestamptz) to service_role;
