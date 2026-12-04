-- Avviso per email 7 giorni prima di ogni serata.
-- 1. Tutte le serate iniziano alle 21:00 (e quelle nuove, se non si scrive altro).
-- 2. Interruttore per persona: avvisi_email, acceso di default.
-- 3. Registro degli avvisi: una riga per persona e per serata, scritta PRIMA
--    dell'invio, così nessuno riceve due volte lo stesso avviso.
-- 4. Tetto giornaliero: si prenota solo fino al tetto, il resto va al giorno dopo.
-- 5. Promemoria «il voto chiude stanotte» per chi non ha votato (stesso schema).
-- 6. Funzioni solo backend. miei_dati() include anche l'interruttore.

update public.serate set ora_inizio = time '21:00';
alter table public.serate alter column ora_inizio set default time '21:00';

alter table public.utenti add column avvisi_email boolean not null default true;
grant update (avvisi_email) on public.utenti to authenticated;

create table public.avvisi_serata_inviati (
  serata_id  uuid not null references public.serate (id) on delete cascade,
  utente_id  uuid not null references public.utenti (id) on delete cascade,
  prenotato_il timestamptz not null default now(),
  primary key (serata_id, utente_id)
);
alter table public.avvisi_serata_inviati enable row level security;
revoke all on public.avvisi_serata_inviati from public, anon, authenticated;

comment on table public.avvisi_serata_inviati is
  'Chi ha già ricevuto (o sta ricevendo) l''avviso di una serata. Chiusa a tutte le persone: la usa solo il backend.';

-- Promemoria «il voto chiude stanotte»: stesso schema, ma solo per chi non ha
-- ancora votato quella serata.
create table public.promemoria_voto_inviati (
  serata_id    uuid not null references public.serate (id) on delete cascade,
  utente_id    uuid not null references public.utenti (id) on delete cascade,
  prenotato_il timestamptz not null default now(),
  primary key (serata_id, utente_id)
);
alter table public.promemoria_voto_inviati enable row level security;
revoke all on public.promemoria_voto_inviati from public, anon, authenticated;

comment on table public.promemoria_voto_inviati is
  'Chi ha già ricevuto (o sta ricevendo) il promemoria di voto di una serata. Chiusa a tutte le persone: la usa solo il backend.';

-- Quante email di avviso e di promemoria sono già state prenotate oggi (giorno
-- UTC, come il tetto giornaliero di Resend). Le email di accesso non sono qui:
-- per loro il tetto di partenza lascia una riserva (config/limits.ts).
create function public.email_prenotate_oggi()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select (
    (select count(*) from public.avvisi_serata_inviati
      where prenotato_il >= date_trunc('day', now() at time zone 'utc') at time zone 'utc')
    +
    (select count(*) from public.promemoria_voto_inviati
      where prenotato_il >= date_trunc('day', now() at time zone 'utc') at time zone 'utc')
  )::integer;
$$;

-- Dà i destinatari che non hanno ancora l'avviso di questa serata e li segna
-- subito come prenotati, ma non oltre il tetto giornaliero (p_tetto; null =
-- senza tetto): gli altri restano senza riga e li riceve la chiamata del giorno
-- dopo, in ordine di iscrizione. Chi spegne l'interruttore dopo non perde
-- niente: non riceve gli avvisi delle serate successive.
create function public.prenota_destinatari_avviso(p_serata uuid, p_tetto integer default null)
returns table (utente_id uuid, email text, lingua public.lingua)
language sql
security definer
set search_path = ''
as $$
  with nuovi as (
    insert into public.avvisi_serata_inviati (serata_id, utente_id)
    select p_serata, u.id
      from public.utenti u
     where u.avvisi_email
       and not exists (select 1 from public.avvisi_serata_inviati a
                        where a.serata_id = p_serata and a.utente_id = u.id)
     order by u.creato_il
     limit case when p_tetto is null then null
                else greatest(p_tetto - public.email_prenotate_oggi(), 0) end
    on conflict do nothing
    returning avvisi_serata_inviati.utente_id
  )
  select u.id, u.email, u.lingua
    from nuovi n
    join public.utenti u on u.id = n.utente_id
   order by u.creato_il;
$$;

-- Rimette in coda chi non ha ricevuto l'email (errore di invio).
create function public.annulla_prenotazione_avviso(p_serata uuid, p_utenti uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.avvisi_serata_inviati
   where serata_id = p_serata and utente_id = any (p_utenti);
$$;

create function public.prenota_destinatari_promemoria(p_serata uuid, p_tetto integer default null)
returns table (utente_id uuid, email text, lingua public.lingua)
language sql
security definer
set search_path = ''
as $$
  with nuovi as (
    insert into public.promemoria_voto_inviati (serata_id, utente_id)
    select p_serata, u.id
      from public.utenti u
     where u.avvisi_email
       and not exists (select 1 from public.voti_serata v
                        where v.serata_id = p_serata and v.utente_id = u.id)
       and not exists (select 1 from public.promemoria_voto_inviati a
                        where a.serata_id = p_serata and a.utente_id = u.id)
     order by u.creato_il
     limit case when p_tetto is null then null
                else greatest(p_tetto - public.email_prenotate_oggi(), 0) end
    on conflict do nothing
    returning promemoria_voto_inviati.utente_id
  )
  select u.id, u.email, u.lingua
    from nuovi n
    join public.utenti u on u.id = n.utente_id
   order by u.creato_il;
$$;

create function public.annulla_prenotazione_promemoria(p_serata uuid, p_utenti uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.promemoria_voto_inviati
   where serata_id = p_serata and utente_id = any (p_utenti);
$$;

revoke all on function public.email_prenotate_oggi() from public, anon, authenticated;
revoke all on function public.prenota_destinatari_avviso(uuid, integer) from public, anon, authenticated;
revoke all on function public.annulla_prenotazione_avviso(uuid, uuid[]) from public, anon, authenticated;
revoke all on function public.prenota_destinatari_promemoria(uuid, integer) from public, anon, authenticated;
revoke all on function public.annulla_prenotazione_promemoria(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.email_prenotate_oggi() to service_role;
grant execute on function public.prenota_destinatari_avviso(uuid, integer) to service_role;
grant execute on function public.annulla_prenotazione_avviso(uuid, uuid[]) to service_role;
grant execute on function public.prenota_destinatari_promemoria(uuid, integer) to service_role;
grant execute on function public.annulla_prenotazione_promemoria(uuid, uuid[]) to service_role;

-- miei_dati() include anche l'interruttore.
create or replace function public.miei_dati()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'esportato_il', now(),
    'profilo', (
      select jsonb_build_object(
        'email', u.email,
        'nome_pubblico', u.nome_pubblico,
        'mostra_nome_pubblico', u.mostra_nome_pubblico,
        'lingua', u.lingua,
        'avvisi_email', u.avvisi_email,
        'creato_il', u.creato_il,
        'ultimo_accesso', u.ultimo_accesso)
        from public.utenti u
       where u.id = (select auth.uid())
    ),
    'voti', coalesce((
      select jsonb_agg(
               jsonb_build_object('serata', s.data, 'film', f.titolo, 'votato_il', v.votato_il)
               order by s.data)
        from public.voti_serata v
        join public.serate s on s.id = v.serata_id
        join public.film f on f.id = v.film_id
       where v.utente_id = (select auth.uid())
    ), '[]'::jsonb),
    'presenze', coalesce((
      select jsonb_agg(
               jsonb_build_object('serata', s.data, 'registrata_il', p.registrata_il)
               order by s.data)
        from public.presenze p
        join public.serate s on s.id = p.serata_id
       where p.utente_id = (select auth.uid())
    ), '[]'::jsonb),
    'valutazioni', coalesce((
      select jsonb_agg(
               jsonb_build_object('serata', s.data, 'film', f.titolo, 'voto', a.voto, 'valutata_il', a.valutata_il)
               order by s.data)
        from public.valutazioni a
        join public.serate s on s.id = a.serata_id
        join public.film f on f.id = a.film_id
       where a.utente_id = (select auth.uid())
    ), '[]'::jsonb),
    'proposte', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'titolo', f.titolo, 'anno', f.anno, 'paese', f.paese,
                 'motivazione', f.motivazione, 'categoria', f.categoria,
                 'link', f.link, 'stato', f.stato,
                 'mostra_nome', f.mostra_nome, 'creata_il', f.creato_il)
               order by f.creato_il)
        from public.film f
       where f.proposto_da = (select auth.uid())
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.miei_dati() from public, anon;
