-- Le ultime tre serate sono decise: il film è fisso (serate non votabili) e
-- non concorre alle altre. Locandine e trame si completano da TMDB
-- (Amministrazione → «Cerca locandina»).

insert into public.film (titolo, anno, paese, motivazione, stato, regista) values
  ('Il dottor Stranamore', 1964, 'Regno Unito / Stati Uniti',
   'Mentre la guerra fredda precipita verso la catastrofe nucleare, una commedia nerissima sulla follia del potere.',
   'approvato', 'Stanley Kubrick'),
  ('E.T. l''extra-terrestre', 1982, 'Stati Uniti',
   'Un bambino nasconde un piccolo alieno smarrito e lo aiuta a tornare a casa: un classico per tutta la famiglia.',
   'approvato', 'Steven Spielberg'),
  ('La vita è bella', 1997, 'Italia',
   'Un padre protegge il figlio dall''orrore inventando un gioco: una favola sulla dignità e sull''immaginazione.',
   'approvato', 'Roberto Benigni');

update public.serate set film_assegnato_id = (select id from public.film where titolo = 'Il dottor Stranamore') where data = '2027-05-26';
update public.serate set film_assegnato_id = (select id from public.film where titolo = 'E.T. l''extra-terrestre') where data = '2027-06-09';
update public.serate set film_assegnato_id = (select id from public.film where titolo = 'La vita è bella') where data = '2027-06-23';
