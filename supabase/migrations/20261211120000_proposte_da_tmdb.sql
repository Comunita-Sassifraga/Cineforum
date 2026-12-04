-- Proposte con il solo titolo: anno, paese e trama arrivano da TMDB (o mancano).
-- Paese, trama e categoria diventano facoltativi; si tiene l'id di TMDB per
-- trovare la locandina e per non proporre due volte lo stesso film.

alter table public.film
  add column tmdb_id integer check (tmdb_id > 0),
  alter column paese drop not null,
  alter column motivazione drop not null,
  alter column categoria drop not null;

create index film_tmdb_id_idx on public.film (tmdb_id) where tmdb_id is not null;

drop function public.proponi_film(text, integer, text, text, text, text, boolean);

-- Rispecchia validaProposta (lib/film-validazione.ts) e MAX_PROPOSTE_PER_PERSONA
-- (config/cineforum.ts). Esiti d'errore: non_autorizzato, non_valido, gia_proposto, limite.
create function public.proponi_film(
  p_titolo      text,
  p_anno        integer,
  p_paese       text,
  p_trama       text,
  p_tmdb_id     integer,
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
  v_paese  text := nullif(btrim(coalesce(p_paese, '')), '');
  v_trama  text := nullif(btrim(coalesce(p_trama, '')), '');
  v_id     uuid;
begin
  if v_utente is null then
    raise exception 'non_autorizzato';
  end if;
  if char_length(v_titolo) not between 1 and 120
     or p_anno is null or p_anno not between 1895 and 2027
     or (v_paese is not null and char_length(v_paese) > 80)
     or (v_trama is not null and char_length(v_trama) > 500)
     or (p_tmdb_id is not null and p_tmdb_id < 1) then
    raise exception 'non_valido';
  end if;

  -- Lo stesso film non si propone due volte finché è in attesa o approvato.
  if exists (
    select 1 from public.film
    where stato in ('in_attesa', 'approvato')
      and ((p_tmdb_id is not null and tmdb_id = p_tmdb_id)
           or (lower(btrim(titolo)) = lower(v_titolo) and anno = p_anno))
  ) then
    raise exception 'gia_proposto';
  end if;

  -- Tutte le proposte contano, anche le rifiutate e le ritirate.
  if (select count(*) from public.film where proposto_da = v_utente) >= 3 then
    raise exception 'limite';
  end if;

  insert into public.film (titolo, anno, paese, motivazione, tmdb_id, stato,
                           proposto_da, mostra_nome, ordine_iniziale)
  values (v_titolo, p_anno, v_paese, v_trama, p_tmdb_id, 'in_attesa',
          v_utente, coalesce(p_mostra_nome, false),
          (select coalesce(max(ordine_iniziale), 0) + 1 from public.film))
  returning id into v_id;
  return v_id;
end
$$;

revoke all on function public.proponi_film(text, integer, text, text, integer, boolean) from public, anon;
grant execute on function public.proponi_film(text, integer, text, text, integer, boolean) to authenticated;
