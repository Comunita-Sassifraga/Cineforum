-- Le ultime tre serate tornano votabili: Il dottor Stranamore, E.T. e La vita è
-- bella restano il film di partenza (vince chi ha più voti, senza voti restano
-- loro) e rientrano tra i film in gara. Con la serata votabile il film non è più
-- riservato (vedi la funzione di voto di 20261211130000).
update public.serate set votabile = true where data in ('2027-05-26', '2027-06-09', '2027-06-23');

-- Descrizioni dei film: al più 50 parole.
-- Quelle in programma erano molto brevi (11-24 parole), quelle prese da TMDB
-- lunghe fino a 500 caratteri: ora sono tutte tra le 40 e le 50 parole circa.
-- Il limite vale anche per le nuove proposte (stesso controllo in lib/film-validazione.ts).

update public.film set motivazione = 'In una valle occitana del Piemonte arriva un pastore francese con la famiglia, per ricominciare tra i monti. All''inizio il paese lo accoglie, poi la diffidenza cresce. Un film sulla montagna, sull''ospitalità e sulla fatica di accettare chi viene da fuori.'
  where titolo = 'Il vento fa il suo giro' and stato = 'approvato';
update public.film set motivazione = 'Seydou e Moussa, due cugini sedicenni di Dakar, lasciano il Senegal per raggiungere l''Europa. Il film segue il loro viaggio tra deserto, violenza e speranza, raccontato dalla loro parte e non da quella di chi li aspetta. Un racconto di formazione che mette al centro le persone.'
  where titolo = 'Io capitano' and stato = 'approvato';
update public.film set motivazione = 'In un villaggio africano la strega Karabà ha prosciugato la fonte e fatto sparire gli uomini. Kirikù, piccolissimo ma coraggioso e curioso, parte per scoprire perché è tanto cattiva. Una fiaba d''animazione sull''intelligenza e sulla gentilezza, adatta a bambine, bambini e adulti.'
  where titolo = 'Kirikù e la strega Karabà' and stato = 'approvato';
update public.film set motivazione = 'Marjane cresce a Teheran tra la rivoluzione islamica e la guerra, poi parte per studiare a Vienna e torna in un Iran che sente sempre meno suo. Un''autobiografia in animazione bianco e nero, ironica e commovente, su libertà, famiglia ed esilio.'
  where titolo = 'Persepolis' and stato = 'approvato';
update public.film set motivazione = 'Roma sta vivendo il terzo anno senza pioggia: il Tevere è asciutto e l''acqua è razionata. Un film corale di Paolo Virzì intreccia le storie di molti personaggi, tra paure e egoismi. Il ritratto di una comunità messa alla prova dalla scarsità d''acqua.'
  where titolo = 'Siccità' and stato = 'approvato';
update public.film set motivazione = 'Mille anni dopo un disastro, la Terra è coperta da una foresta tossica. La principessa Nausicaä difende la sua valle e cerca di capire e salvare la natura invece di combatterla. Il grande film ecologista di Miyazaki, per grandi e piccoli.'
  where titolo = 'Nausicaä della Valle del vento' and stato = 'approvato';
update public.film set motivazione = 'Due sorelle si trasferiscono in campagna con il padre, in attesa che la madre guarisca in ospedale. Nel bosco incontrano Totoro, un gigantesco spirito gentile. Un classico di Miyazaki, fatto di meraviglia quotidiana e fantasia, per bambini e adulti.'
  where titolo = 'Il mio vicino Totoro' and stato = 'approvato';
update public.film set motivazione = 'A Riyadh Wadjda, dieci anni, sogna una bicicletta verde, ma alle ragazze non è permesso andarci. Per comprarla decide di vincere un concorso di recitazione del Corano. Un film delicato e pieno di determinazione, il primo girato interamente in Arabia Saudita da una regista donna.'
  where titolo = 'Wadjda' and stato = 'approvato';
update public.film set motivazione = 'Zain, un ragazzino di circa dodici anni, vive nei quartieri poveri di Beirut e cita in giudizio i genitori per averlo messo al mondo. Un''aula di tribunale e una lunga storia di strada, fame e solidarietà raccontano un''infanzia negata. Un film duro, che apre molte domande sulla responsabilità degli adulti.'
  where titolo = 'Cafarnao' and stato = 'approvato';
update public.film set motivazione = 'Totò, bambino siciliano, passa le giornate nel cinema del paese accanto ad Alfredo, il proiezionista che gli insegna il mestiere e la vita. Anni dopo, da regista affermato, torna per un funerale. Una storia di comunità, nostalgia e amore per il cinema.'
  where titolo = 'Nuovo cinema Paradiso' and stato = 'approvato';
update public.film set motivazione = 'Lazzaro, giovane contadino di una tenuta isolata dal mondo, è di una bontà fuori dal tempo. Lavora per tutti senza chiedere nulla, finché un evento lo trasporta nella città di oggi. Una favola contemporanea di Alice Rohrwacher sullo sfruttamento e sull''innocenza.'
  where titolo = 'Lazzaro felice' and stato = 'approvato';
update public.film set motivazione = 'Dopo un''inondazione che ha sommerso il mondo, un gatto sale su una barca insieme a un capibara, un lemure, un cane e un uccello. Un viaggio d''animazione senza dialoghi, fatto di paure e di aiuto reciproco, che parla di convivenza tra specie diverse.'
  where titolo = 'Flow' and stato = 'approvato';
update public.film set motivazione = 'Il fotografo brasiliano Sebastião Salgado ha attraversato il mondo per raccontare lavoro, migrazioni, guerre e natura. Wim Wenders e il figlio Juliano ne ricostruiscono il percorso, fino alla rinascita di una foresta. Un documentario sulla bellezza e sulla fragilità del pianeta.'
  where titolo = 'Il sale della terra' and stato = 'approvato';
update public.film set motivazione = 'Nel 1941 un gruppo di soldati italiani viene mandato a presidiare una piccola isola greca e viene presto dimenticato dalla guerra. Tra fraternità con gli abitanti, amori e quotidianità, la vita di comunità prende il posto delle armi. Una commedia dolce, premio Oscar nel 1992.'
  where titolo = 'Mediterraneo' and stato = 'approvato';
update public.film set motivazione = 'Dopo la laurea, Christopher McCandless lascia tutto e parte da solo verso l''Alaska, incontrando lungo il cammino persone che lo segnano. Sean Penn ne racconta la storia vera. Un film sulla libertà, sul bisogno degli altri e sul rapporto con la natura, da discutere insieme.'
  where titolo = 'Into the Wild - Nelle terre selvagge' and stato = 'approvato';
update public.film set motivazione = 'Pietro, ragazzo di città, e Bruno, che vive in un paesino della Valle d''Aosta, diventano amici da bambini tra boschi e ghiacciai. Si perdono e si ritrovano negli anni. Un film sulla montagna come casa e sul peso delle scelte, tratto dal romanzo di Paolo Cognetti.'
  where titolo = 'Le otto montagne' and stato = 'approvato';
update public.film set motivazione = 'Un generale americano ordina un attacco nucleare contro l''Unione Sovietica e il presidente, i militari e uno scienziato ex nazista cercano di fermare la catastrofe. Kubrick firma una commedia nerissima sulla guerra fredda, sulla follia del potere e sull''assurdità della deterrenza atomica.'
  where titolo = 'Il dottor Stranamore' and stato = 'approvato';
update public.film set motivazione = 'Elliott, un bambino di dieci anni, trova nel giardino di casa un piccolo alieno rimasto sulla Terra, lo nasconde e lo aiuta a mettersi in contatto con i suoi. Spielberg firma un classico sull''amicizia e sull''infanzia, per tutta la famiglia.'
  where titolo = 'E.T. l''extra-terrestre' and stato = 'approvato';
update public.film set motivazione = 'Nell''Italia del 1939 Guido, ebreo italiano di buon cuore, conquista Dora e costruisce una famiglia. Deportato con il figlio in un campo, gli fa credere che tutto sia un grande gioco. Una favola tragica sulla dignità e sul potere dell''immaginazione.'
  where titolo = 'La vita è bella' and stato = 'approvato';

-- Eventuali proposte già presenti con più di 50 parole si tagliano alla cinquantesima.
update public.film
set motivazione = array_to_string((regexp_split_to_array(btrim(motivazione), '\s+'))[1:50], ' ') || '…'
where array_length(regexp_split_to_array(btrim(motivazione), '\s+'), 1) > 50;

alter table public.film
  add constraint film_motivazione_max_50_parole
  check (motivazione is null or array_length(regexp_split_to_array(btrim(motivazione), '\s+'), 1) <= 50);

-- Stessa funzione di prima (20261211120000), con il limite in parole.
create or replace function public.proponi_film(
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
     or (v_trama is not null and (char_length(v_trama) > 500
          or array_length(regexp_split_to_array(v_trama, '\s+'), 1) > 50))
     or (p_tmdb_id is not null and p_tmdb_id < 1) then
    raise exception 'non_valido';
  end if;

  if exists (
    select 1 from public.film
    where stato in ('in_attesa', 'approvato')
      and ((p_tmdb_id is not null and tmdb_id = p_tmdb_id)
           or (lower(btrim(titolo)) = lower(v_titolo) and anno = p_anno))
  ) then
    raise exception 'gia_proposto';
  end if;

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
