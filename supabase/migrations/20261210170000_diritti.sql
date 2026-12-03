-- Diritti della persona: cancellare il proprio account.
-- Riservata al backend: la chiama l'azione di /impostazioni con l'id della
-- sessione. Tolgono la persona, il profilo, i voti, le presenze, le valutazioni
-- e i tentativi di codice (a cascata). Le proposte restano senza proponente,
-- tranne quelle mai approvate e che nessuno ha votato: spariscono.
create function public.cancella_mio_account(p_utente uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from auth.users where id = p_utente) then
    raise exception 'non_trovato';
  end if;

  delete from public.film f
  where f.proposto_da = p_utente
    and f.stato in ('in_attesa', 'rifiutato')
    and not exists (select 1 from public.voti_serata v where v.film_id = f.id)
    and not exists (select 1 from public.valutazioni a where a.film_id = f.id);

  delete from auth.users where id = p_utente;
end
$$;

revoke all on function public.cancella_mio_account(uuid) from public, anon, authenticated;
grant execute on function public.cancella_mio_account(uuid) to service_role;
