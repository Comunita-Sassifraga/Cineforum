-- Il Film Club si tiene ogni mercoledì (non più ogni due): 24 serate dal 20
-- gennaio al 30 giugno 2027. Si aggiungono le 12 serate intermedie, con i cinque
-- film nuovi più altri già in gara come film di partenza (resta il voto a
-- decidere). La serata ospite del 3 marzo e quella già decisa del 12 maggio
-- non cambiano. Locandine e trame si completano da TMDB (Amministrazione →
-- «Cerca locandina»). La migrazione si può rilanciare: non duplica nulla.

insert into public.film (titolo, anno, paese, motivazione, categoria, stato, regista, ordine_iniziale)
select v.* from (values
  ('Batman Begins', 2005, 'Stati Uniti / Regno Unito',
   'Bruce Wayne, orfano di genitori assassinati, parte lontano per imparare a dominare la paura e torna a Gotham, una città in mano alla corruzione. Nasce così Batman: un film d''azione sulle ferite del passato, sulla giustizia e sul coraggio di trasformare la paura in forza.',
   'mondo', 'approvato', 'Christopher Nolan', 16),
  ('Everything Everywhere All at Once', 2022, 'Stati Uniti',
   'Evelyn gestisce una lavanderia, ha una figlia lontana e un controllo fiscale addosso. Scopre di poter entrare in infiniti universi paralleli per salvare il multiverso. Un film folle, commovente e pieno di invenzione, sul rapporto tra madre e figlia e sul senso delle nostre scelte.',
   'mondo', 'approvato', 'Daniel Kwan e Daniel Scheinert', 17),
  ('Belle & Sebastien', 2013, 'Francia',
   'Nelle Alpi francesi, durante la Seconda guerra mondiale, il piccolo Sébastien si lega a Belle, una grande cagna di montagna che tutti credono pericolosa. Insieme aiutano chi fugge a passare il confine. Un film per tutta la famiglia su amicizia, coraggio e vita tra i monti.',
   'bambini', 'approvato', 'Nicolas Vanier', 18),
  ('Honeyland', 2019, 'Macedonia del Nord',
   'Hatidze vive con la madre anziana in un villaggio di montagna quasi abbandonato della Macedonia del Nord e raccoglie miele selvatico rispettando le api. L''arrivo di una famiglia di allevatori mette alla prova l''equilibrio. Un documentario su natura, comunità e pressione del guadagno.',
   'montagna', 'approvato', 'Tamara Kotevska e Ljubomir Stefanov', 19),
  ('Don''t Look Up', 2021, 'Stati Uniti',
   'Due astronomi scoprono che una cometa distruggerà la Terra, ma media, politica e imprese non li ascoltano: tra spettacolo, interessi e profitto, l''allarme si perde. Una satira feroce e a tratti comica su come una società affronta le verità scomode.',
   'mondo', 'approvato', 'Adam McKay', 20)
) as v (titolo, anno, paese, motivazione, categoria, stato, regista, ordine_iniziale)
where not exists (select 1 from public.film f where f.titolo = v.titolo);

-- Serate intermedie: votabili, al teatro, alle 21:00 (ora d'inizio di partenza).
insert into public.serate (data, votabile, luogo)
select d::date, true, 'Teatro comunale di Ronco Canavese'
from generate_series('2027-01-20'::date, '2027-06-30'::date, interval '7 days') as d
where not exists (select 1 from public.serate s where s.data = d::date);

-- Film di partenza delle serate nuove (solo dove non ce n'è già uno).
update public.serate s
set film_assegnato_id = f.id
from (values
  ('2027-01-27'::date, 'Belle & Sebastien'),
  ('2027-02-10'::date, 'Batman Begins'),
  ('2027-02-24'::date, 'Honeyland'),
  ('2027-03-10'::date, 'Wadjda'),
  ('2027-03-24'::date, 'Everything Everywhere All at Once'),
  ('2027-04-07'::date, 'Nausicaä della Valle del vento'),
  ('2027-04-21'::date, 'Into the Wild - Nelle terre selvagge'),
  ('2027-05-05'::date, 'Don''t Look Up'),
  ('2027-05-19'::date, 'Lazzaro felice'),
  ('2027-06-02'::date, 'Il sale della terra'),
  ('2027-06-16'::date, 'Flow'),
  ('2027-06-30'::date, 'Mediterraneo')
) as a (data, titolo)
join public.film f on f.titolo = a.titolo and f.stato = 'approvato'
where s.data = a.data and s.film_assegnato_id is null;
