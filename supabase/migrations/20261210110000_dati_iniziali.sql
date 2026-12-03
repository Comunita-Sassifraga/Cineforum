-- Dati iniziali: 10 proposte già approvate e le 12 serate del calendario
-- (ogni 2 mercoledì dal 20 gennaio al 23 giugno 2027). Le date coincidono con
-- generaDateSerate() in lib/calendario.ts (tests/rls.test.ts le controlla).

insert into public.film (titolo, anno, paese, motivazione, categoria, stato, ordine_iniziale) values
  ('Il vento fa il suo giro', 2005, 'Italia',
   'Un pastore francese arriva in una valle occitana del Piemonte: la montagna che accoglie, e che fatica ad accogliere.',
   'montagna', 'approvato', 1),
  ('Io capitano', 2023, 'Italia / Senegal',
   'Il viaggio di due ragazzi dal Senegal all''Europa, raccontato dalla loro parte.',
   'mondo', 'approvato', 2),
  ('Kirikù e la strega Karabà', 1998, 'Francia / Belgio',
   'Un piccolo eroe africano che risolve i problemi con l''intelligenza. Per bambine, bambini e adulti.',
   'bambini', 'approvato', 3),
  ('Le otto montagne', 2022, 'Italia / Belgio / Francia',
   'Un''amicizia lunga una vita tra Torino e le Alpi della Valle d''Aosta.',
   'montagna', 'approvato', 4),
  ('Persepolis', 2007, 'Francia / Iran',
   'L''infanzia e l''esilio di una ragazza iraniana, in animazione in bianco e nero.',
   'mondo', 'approvato', 5),
  ('Heidi', 2015, 'Svizzera / Germania',
   'La bambina delle Alpi svizzere, per una serata da vedere con tutta la famiglia.',
   'bambini', 'approvato', 6),
  ('Timbuktu', 2014, 'Mauritania / Francia',
   'Una città del Mali sotto l''occupazione jihadista, vista dalla gente comune.',
   'mondo', 'approvato', 7),
  ('Il mio vicino Totoro', 1988, 'Giappone',
   'Due sorelle in campagna e uno spirito del bosco: un classico dell''animazione.',
   'bambini', 'approvato', 8),
  ('Wadjda', 2012, 'Arabia Saudita',
   'Una ragazzina vuole una bicicletta in un paese dove alle donne non è permessa.',
   'mondo', 'approvato', 9),
  ('Cafarnao', 2018, 'Libano',
   'Un ragazzo di Beirut cita in giudizio i genitori per averlo messo al mondo.',
   'mondo', 'approvato', 10);

insert into public.serate (data, votabile)
select d::date, row_number() over (order by d) <= 8
from generate_series('2027-01-20'::date, '2027-06-30'::date, interval '14 days') as d;

-- Assegnazione iniziale delle prime otto serate.
update public.serate s
set film_assegnato_id = f.id
from (values
  ('2027-01-20'::date, 'Il vento fa il suo giro'),
  ('2027-02-03', 'Io capitano'),
  ('2027-02-17', 'Kirikù e la strega Karabà'),
  ('2027-03-03', 'Le otto montagne'),
  ('2027-03-17', 'Persepolis'),
  ('2027-03-31', 'Heidi'),
  ('2027-04-14', 'Timbuktu'),
  ('2027-04-28', 'Il mio vicino Totoro')
) as a (data, titolo)
join public.film f on f.titolo = a.titolo
where s.data = a.data;
