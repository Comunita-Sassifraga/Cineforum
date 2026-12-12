-- Ogni film mostra un link alla sua scheda su TMDB: la vista pubblica espone
-- anche l'id di TMDB (un numero pubblico, nessun dato personale). La colonna
-- nuova va in coda, come chiede «create or replace view».

create or replace view public.film_pubblici
with (security_invoker = false) as
select f.id, f.titolo, f.anno, f.paese, f.motivazione, f.categoria, f.link,
       case when f.mostra_nome then u.nome_pubblico end as nome_proponente,
       f.regista,
       f.tmdb_id
from public.film f
left join public.utenti u on u.id = f.proposto_da
where f.stato = 'approvato';
