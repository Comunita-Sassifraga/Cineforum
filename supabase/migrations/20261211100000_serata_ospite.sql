-- Serata ospite: il 12 maggio 2027 è a cura di Altra quota APS e proietta
-- «Le otto montagne». Al suo posto, nella serata del 3 marzo (votabile come le
-- altre), entra «Siccità» (Paolo Virzì, 2022).

alter table public.serate
  add column a_cura_di text check (char_length(a_cura_di) between 1 and 80);

-- La vista aggiunge la colonna in fondo (create or replace non riordina).
create or replace view public.serate_pubbliche
with (security_invoker = false) as
select id, data, ora_inizio, luogo, votabile, film_assegnato_id, a_cura_di
from public.serate;

insert into public.film (titolo, anno, paese, motivazione, categoria, stato, ordine_iniziale)
values ('Siccità', 2022, 'Italia',
  'Roma dopo tre anni senza pioggia: un film corale di Paolo Virzì su una città e una comunità messe alla prova dalla scarsità d''acqua.',
  'mondo', 'approvato', 4);

-- «Le otto montagne» passa alla serata ospite: fuori dalla gara delle altre serate.
update public.film set ordine_iniziale = null where titolo = 'Le otto montagne';

update public.serate
set film_assegnato_id = (select id from public.film where titolo = 'Siccità')
where data = '2027-03-03';

update public.serate
set a_cura_di = 'Altra quota APS',
    film_assegnato_id = (select id from public.film where titolo = 'Le otto montagne')
where data = '2027-05-12';

-- Il film di una serata ospite è riservato a quella serata: non si vota altrove.
create or replace function public.vota_serata_a(p_serata uuid, p_film uuid, p_adesso timestamptz)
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
  if not exists (select 1 from public.film where id = p_film and stato = 'approvato')
     or exists (select 1 from public.serate where a_cura_di is not null and film_assegnato_id = p_film) then
    return 'film_non_votabile';
  end if;

  insert into public.voti_serata (utente_id, serata_id, film_id)
  values (v_utente, p_serata, p_film)
  on conflict (utente_id, serata_id)
  do update set film_id = excluded.film_id, votato_il = now();
  return 'ok';
end
$$;
