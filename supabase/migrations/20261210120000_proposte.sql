-- Proposte di film e moderazione. Le funzioni girano come la persona che le
-- chiama: l'identità è sempre auth.uid(), mai un parametro.

-- Rispecchia validaProposta (lib/film-validazione.ts) e MAX_PROPOSTE_PER_PERSONA
-- (config/cineforum.ts).
create function public.proponi_film(
  p_titolo      text,
  p_anno        integer,
  p_paese       text,
  p_motivazione text,
  p_categoria   text,
  p_link        text,
  p_mostra_nome boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_utente uuid := (select auth.uid());
  v_titolo text := btrim(coalesce(p_titolo, ''));
  v_paese  text := btrim(coalesce(p_paese, ''));
  v_motiv  text := btrim(coalesce(p_motivazione, ''));
  v_link   text := nullif(btrim(coalesce(p_link, '')), '');
  v_id     uuid;
begin
  if v_utente is null then
    raise exception 'non_autorizzato';
  end if;
  if char_length(v_titolo) not between 1 and 120
     or p_anno is null or p_anno not between 1895 and 2027
     or char_length(v_paese) not between 1 and 80
     or char_length(v_motiv) not between 1 and 500
     or p_categoria is null or p_categoria not in ('montagna', 'mondo', 'bambini')
     or (v_link is not null and (v_link !~* '^https?://' or char_length(v_link) > 300)) then
    raise exception 'non_valido';
  end if;

  -- Tutte le proposte contano, anche le rifiutate e le ritirate.
  if (select count(*) from public.film where proposto_da = v_utente) >= 3 then
    raise exception 'limite';
  end if;

  insert into public.film (titolo, anno, paese, motivazione, categoria, link, stato,
                           proposto_da, mostra_nome, ordine_iniziale)
  values (v_titolo, p_anno, v_paese, v_motiv, p_categoria, v_link, 'in_attesa',
          v_utente, coalesce(p_mostra_nome, false),
          (select coalesce(max(ordine_iniziale), 0) + 1 from public.film))
  returning id into v_id;
  return v_id;
end
$$;

revoke all on function public.proponi_film(text, integer, text, text, text, text, boolean) from public, anon;
grant execute on function public.proponi_film(text, integer, text, text, text, text, boolean) to authenticated;

create function public.decidi_film(p_film uuid, p_decisione text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stato text;
begin
  if not public.is_amministratore() then
    raise exception 'non_autorizzato';
  end if;
  v_stato := case p_decisione
    when 'approva' then 'approvato'
    when 'rifiuta' then 'rifiutato'
    when 'ritira'  then 'ritirato'
  end;
  if v_stato is null then
    raise exception 'non_valido';
  end if;
  update public.film set stato = v_stato where id = p_film;
  if not found then
    raise exception 'non_trovato';
  end if;
end
$$;

revoke all on function public.decidi_film(uuid, text) from public, anon;
grant execute on function public.decidi_film(uuid, text) to authenticated;
