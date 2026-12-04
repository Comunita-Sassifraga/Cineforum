-- In gara entrano Nausicaä della Valle del vento (al posto di Heidi) e Into the
-- Wild (al posto di Timbuktu); si aggiungono cinque film da votare. Heidi e
-- Timbuktu restano in archivio come ritirati. Locandine da Amministrazione →
-- «Cerca locandina».

update public.film set stato = 'ritirato', ordine_iniziale = null
where titolo in ('Heidi', 'Timbuktu');

insert into public.film (titolo, anno, paese, motivazione, categoria, stato, regista, ordine_iniziale) values
  ('Nausicaä della Valle del vento', 1984, 'Giappone',
   'Una principessa e la sua valle, tra un mondo avvelenato e il rispetto per la natura: Miyazaki per grandi e piccoli.',
   'bambini', 'approvato', 'Hayao Miyazaki', 6),
  ('Into the Wild - Nelle terre selvagge', 2007, 'Stati Uniti',
   'Un giovane lascia tutto e parte verso l''Alaska: natura, libertà e solitudine, da discutere insieme.',
   'montagna', 'approvato', 'Sean Penn', 7),
  ('Nuovo cinema Paradiso', 1988, 'Italia / Francia',
   'Un ragazzo, il cinema del paese e il suo proiezionista: una storia di comunità e di amore per il cinema.',
   null, 'approvato', 'Giuseppe Tornatore', 11),
  ('Lazzaro felice', 2018, 'Italia / Svizzera / Francia / Germania',
   'Una comunità contadina isolata dal mondo e un ragazzo di una bontà fuori dal tempo.',
   null, 'approvato', 'Alice Rohrwacher', 12),
  ('Flow', 2024, 'Lettonia / Francia / Belgio',
   'Un gatto e altri animali su una barca nel mondo sommerso: animazione senza parole per tutta la famiglia.',
   'bambini', 'approvato', 'Gints Zilbalodis', 13),
  ('Il sale della terra', 2014, 'Brasile / Francia / Italia',
   'Il fotografo Sebastião Salgado e i suoi viaggi tra lavoro, migrazioni e natura, raccontati da Wim Wenders.',
   'mondo', 'approvato', 'Wim Wenders e Juliano Ribeiro Salgado', 14),
  ('Mediterraneo', 1991, 'Italia',
   'Soldati italiani dimenticati su un''isola greca nella guerra: una commedia dolce sulla vita di comunità.',
   null, 'approvato', 'Gabriele Salvatores', 15);
