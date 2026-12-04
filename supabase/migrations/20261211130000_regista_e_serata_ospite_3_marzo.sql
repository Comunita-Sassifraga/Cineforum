-- 1. Il regista di ogni film (da TMDB per le proposte nuove; qui per i film già presenti).
-- 2. La serata «a cura di Altra quota APS» è quella di Siccità (3 marzo), non quella
--    di Le otto montagne (12 maggio). La serata ospite non si vota.
-- 3. Un film già deciso per una serata non votabile (o ospite) non si vota altrove.

alter table public.film add column regista text check (char_length(regista) between 1 and 120);

update public.film f set regista = d.regista
from (values
  ('Il vento fa il suo giro', 'Giorgio Diritti'),
  ('Io capitano', 'Matteo Garrone'),
  ('Kirikù e la strega Karabà', 'Michel Ocelot'),
  ('Le otto montagne', 'Felix Van Groeningen e Charlotte Vandermeersch'),
  ('Persepolis', 'Marjane Satrapi e Vincent Paronnaud'),
  ('Heidi', 'Alain Gsponer'),
  ('Timbuktu', 'Abderrahmane Sissako'),
  ('Il mio vicino Totoro', 'Hayao Miyazaki'),
  ('Wadjda', 'Haifaa al-Mansour'),
  ('Cafarnao', 'Nadine Labaki'),
  ('Siccità', 'Paolo Virzì')
) as d (titolo, regista)
where f.titolo = d.titolo;

-- La vista aggiunge la colonna in fondo (create or replace non riordina).
create or replace view public.film_pubblici
with (security_invoker = false) as
select f.id, f.titolo, f.anno, f.paese, f.motivazione, f.categoria, f.link,
       case when f.mostra_nome then u.nome_pubblico end as nome_proponente,
       f.regista
from public.film f
left join public.utenti u on u.id = f.proposto_da
where f.stato = 'approvato';

delete from public.voti_serata where serata_id in (select id from public.serate where data = '2027-03-03');

update public.serate
set a_cura_di = 'Altra quota APS',
    votabile = false,
    film_assegnato_id = (select id from public.film where titolo = 'Siccità')
where data = '2027-03-03';

update public.serate set a_cura_di = null where data = '2027-05-12';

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
     or exists (
       select 1 from public.serate
       where film_assegnato_id = p_film and (a_cura_di is not null or not votabile)
     ) then
    return 'film_non_votabile';
  end if;

  insert into public.voti_serata (utente_id, serata_id, film_id)
  values (v_utente, p_serata, p_film)
  on conflict (utente_id, serata_id)
  do update set film_id = excluded.film_id, votato_il = now();
  return 'ok';
end
$$;
