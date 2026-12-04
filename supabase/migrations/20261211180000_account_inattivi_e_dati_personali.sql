-- Account inattivi e dati personali.
--
-- 1. segna_attivita(): tiene aggiornato `ultimo_accesso` anche per chi resta
--    collegato. Prima si aggiornava solo all'apertura del link di accesso, ma la
--    sessione si rinnova a ogni visita: chi usa il sito per mesi senza rifare
--    l'accesso sarebbe sembrato inattivo. Scrive al più una volta al giorno.
-- 2. pulisci_account_inattivi(): cancella, come cancella_mio_account, chi non
--    accede da p_mesi mesi. Gli amministratori restano: si tolgono a mano.
-- 3. miei_dati(): tutto ciò che il sito conserva sulla persona che chiama, per
--    il diritto di avere una copia dei propri dati (portabilità).

-- ---------------------------------------------------------------------------
-- segna_attivita(): chiamata dall'app a ogni pagina di chi è collegato. Gira
-- con i permessi di chi chiama e tocca solo la sua riga.
-- ---------------------------------------------------------------------------
create function public.segna_attivita()
returns void
language sql
set search_path = ''
as $$
  update public.utenti
     set ultimo_accesso = now()
   where id = (select auth.uid())
     and ultimo_accesso < now() - interval '1 day';
$$;

revoke all on function public.segna_attivita() from public, anon;
grant execute on function public.segna_attivita() to authenticated;

-- ---------------------------------------------------------------------------
-- pulisci_account_inattivi(): la chiama la pulizia notturna. Meno di 6 mesi è
-- quasi certamente un errore di scrittura: si rifiuta, per non cancellare tutti.
-- ---------------------------------------------------------------------------
create function public.pulisci_account_inattivi(p_mesi integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id       uuid;
  v_rimossi  integer := 0;
begin
  if p_mesi is null or p_mesi < 6 then
    raise exception 'periodo_troppo_breve';
  end if;

  for v_id in
    select u.id
      from public.utenti u
     where u.ultimo_accesso < now() - make_interval(months => p_mesi)
       and not exists (select 1 from public.amministratori a where a.utente_id = u.id)
  loop
    perform public.cancella_mio_account(v_id);
    v_rimossi := v_rimossi + 1;
  end loop;

  return v_rimossi;
end
$$;

revoke all on function public.pulisci_account_inattivi(integer) from public, anon, authenticated;
grant execute on function public.pulisci_account_inattivi(integer) to service_role;

-- ---------------------------------------------------------------------------
-- miei_dati(): un solo documento JSON con i dati della persona che chiama.
-- Niente identificativi interni, niente dati tecnici di sicurezza (impronte
-- delle richieste di link e tentativi del codice, che durano un'ora).
-- ---------------------------------------------------------------------------
create function public.miei_dati()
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
grant execute on function public.miei_dati() to authenticated;
