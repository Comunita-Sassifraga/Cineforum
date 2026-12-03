-- Amministrazione. Funzioni riservate al backend (service_role): ricevono
-- l'identità dell'amministratore come parametro e la verificano; le chiama la
-- pagina /amministrazione dopo aver controllato la sessione.
-- L'amministratore non vede mai gli indirizzi email delle persone.

create function public.apri_serata_al_voto(p_amministratore uuid, p_serata uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.amministratori where utente_id = p_amministratore) then
    raise exception 'non_autorizzato';
  end if;
  update public.serate set votabile = true where id = p_serata;
  if not found then
    raise exception 'non_trovato';
  end if;
end
$$;

-- Ora "HH:MM" o null; luogo testo breve o null (il vuoto vale null).
create function public.imposta_serata(
  p_amministratore uuid, p_serata uuid, p_ora text, p_luogo text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_luogo text := nullif(btrim(coalesce(p_luogo, '')), '');
begin
  if not exists (select 1 from public.amministratori where utente_id = p_amministratore) then
    raise exception 'non_autorizzato';
  end if;
  if (p_ora is not null and p_ora !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')
     or (v_luogo is not null and char_length(v_luogo) > 100) then
    raise exception 'non_valido';
  end if;
  update public.serate
  set ora_inizio = p_ora::time, luogo = v_luogo
  where id = p_serata;
  if not found then
    raise exception 'non_trovato';
  end if;
end
$$;

-- Toglie la persona e, a cascata, il suo profilo, i voti, le presenze e le
-- valutazioni. Le sue proposte restano, senza proponente. Un amministratore non
-- si rimuove: si toglierebbe prima la riga in `amministratori`.
create function public.rimuovi_utente(p_amministratore uuid, p_utente uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.amministratori where utente_id = p_amministratore) then
    raise exception 'non_autorizzato';
  end if;
  if exists (select 1 from public.amministratori where utente_id = p_utente) then
    raise exception 'non_valido';
  end if;
  delete from auth.users where id = p_utente;
  if not found then
    raise exception 'non_trovato';
  end if;
end
$$;

-- Proposte da esaminare: niente proponente, niente email.
create function public.proposte_in_attesa(p_amministratore uuid)
returns table (id uuid, titolo text, anno smallint, paese text, motivazione text, categoria text, link text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.amministratori where utente_id = p_amministratore) then
    raise exception 'non_autorizzato';
  end if;
  return query
    select f.id, f.titolo, f.anno, f.paese, f.motivazione, f.categoria, f.link
    from public.film f
    where f.stato = 'in_attesa'
    order by f.creato_il;
end
$$;

-- Le persone iscritte: nome pubblico (se c'è) e date. Mai l'email.
create function public.elenco_persone(p_amministratore uuid)
returns table (id uuid, nome_pubblico text, creato_il timestamptz, ultimo_accesso timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.amministratori where utente_id = p_amministratore) then
    raise exception 'non_autorizzato';
  end if;
  return query
    select u.id, u.nome_pubblico, u.creato_il, u.ultimo_accesso
    from public.utenti u
    order by u.creato_il desc;
end
$$;

revoke all on function public.apri_serata_al_voto(uuid, uuid) from public, anon, authenticated;
revoke all on function public.imposta_serata(uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.rimuovi_utente(uuid, uuid) from public, anon, authenticated;
revoke all on function public.proposte_in_attesa(uuid) from public, anon, authenticated;
revoke all on function public.elenco_persone(uuid) from public, anon, authenticated;
grant execute on function public.apri_serata_al_voto(uuid, uuid) to service_role;
grant execute on function public.imposta_serata(uuid, uuid, text, text) to service_role;
grant execute on function public.rimuovi_utente(uuid, uuid) to service_role;
grant execute on function public.proposte_in_attesa(uuid) to service_role;
grant execute on function public.elenco_persone(uuid) to service_role;
