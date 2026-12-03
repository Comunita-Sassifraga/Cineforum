-- Persone, accesso con link email, amministratori, limite delle richieste.
-- Solo i dati necessari: email, nome pubblico facoltativo, lingua.

create table public.utenti (
  id                    uuid primary key references auth.users (id) on delete cascade,
  email                 text not null unique,
  nome_pubblico         text check (char_length(nome_pubblico) <= 40),
  mostra_nome_pubblico  boolean not null default false,
  lingua                public.lingua not null default 'it',
  creato_il             timestamptz not null default now(),
  ultimo_accesso        timestamptz not null default now()
);

alter table public.utenti enable row level security;

comment on table public.utenti is
  'Una riga per persona. Solo email (obbligatoria), nome pubblico e lingua. Nessun dato anagrafico.';

-- Una persona legge e modifica solo la propria riga, e solo queste colonne.
grant select on public.utenti to authenticated;
grant update (nome_pubblico, mostra_nome_pubblico, lingua, ultimo_accesso) on public.utenti to authenticated;

create policy utenti_leggi_proprio on public.utenti
  for select to authenticated
  using (id = (select auth.uid()));

create policy utenti_aggiorna_proprio on public.utenti
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Le stringhe vuote diventano NULL: "vuoto" ha una sola rappresentazione.
create function public.normalizza_utente()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.nome_pubblico := nullif(btrim(new.nome_pubblico), '');
  return new;
end
$$;

create trigger utenti_normalizza
  before insert or update on public.utenti
  for each row execute function public.normalizza_utente();

-- ---------------------------------------------------------------------------
-- Il profilo nasce quando il link viene USATO, non quando viene richiesto.
-- Supabase Auth registra l'indirizzo alla richiesta, con email_confirmed_at
-- vuoto fino all'apertura del link. I residui non confermati li toglie la
-- pulizia notturna (pulisci_accessi_incompleti).
-- ---------------------------------------------------------------------------
create function public.crea_utente_da_auth()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email_confirmed_at is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.email_confirmed_at is not null then
    return new;
  end if;
  insert into public.utenti (id, email) values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end
$$;

create trigger utenti_da_auth_conferma
  after insert or update of email_confirmed_at on auth.users
  for each row execute function public.crea_utente_da_auth();

create function public.sincronizza_email_da_auth()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.utenti set email = new.email where id = new.id;
  return new;
end
$$;

create trigger utenti_da_auth_email
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.sincronizza_email_da_auth();

-- ---------------------------------------------------------------------------
-- registra_accesso(): chiamata dall'app subito dopo la verifica del link.
-- Gira con i permessi di chi chiama. Dice true al primo accesso.
-- ---------------------------------------------------------------------------
create function public.registra_accesso()
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_primo boolean;
begin
  select u.creato_il = u.ultimo_accesso
    into v_primo
    from public.utenti u
   where u.id = (select auth.uid());

  if v_primo is null then
    return false;
  end if;

  update public.utenti
     set ultimo_accesso = now()
   where id = (select auth.uid());

  return v_primo;
end
$$;

revoke all on function public.registra_accesso() from public, anon;
grant execute on function public.registra_accesso() to authenticated;

-- ---------------------------------------------------------------------------
-- Amministratori. Nessun permesso a nessuno: si promuove con una istruzione SQL
-- (vedi PUBBLICAZIONE.md). is_amministratore() è la sola porta di lettura.
-- ---------------------------------------------------------------------------
create table public.amministratori (
  utente_id uuid primary key references public.utenti (id) on delete cascade
);

alter table public.amministratori enable row level security;

create function public.is_amministratore()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.amministratori a where a.utente_id = (select auth.uid())
  )
$$;

revoke all on function public.is_amministratore() from public, anon;
grant execute on function public.is_amministratore() to authenticated;

-- ---------------------------------------------------------------------------
-- Limite di richieste di link, per email e per rete, all'ora. Si conservano
-- solo impronte (hash con chiave calcolati dal server), mai un indirizzo; le
-- righe più vecchie di un'ora si cancellano a ogni chiamata.
-- ---------------------------------------------------------------------------
create table public.richieste_link (
  id             uuid primary key default gen_random_uuid(),
  impronta_email text not null,
  impronta_rete  text not null,
  richiesta_il   timestamptz not null default now()
);

create index richieste_link_email on public.richieste_link (impronta_email, richiesta_il);
create index richieste_link_rete  on public.richieste_link (impronta_rete, richiesta_il);

alter table public.richieste_link enable row level security;

create function public.consenti_richiesta_link(
  p_impronta_email text,
  p_impronta_rete  text,
  p_max_email      integer,
  p_max_rete       integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email integer;
  v_rete  integer;
begin
  delete from public.richieste_link
   where richiesta_il < now() - interval '1 hour';

  select count(*) filter (where impronta_email = p_impronta_email),
         count(*) filter (where impronta_rete  = p_impronta_rete)
    into v_email, v_rete
    from public.richieste_link
   where impronta_email = p_impronta_email
      or impronta_rete  = p_impronta_rete;

  if v_email >= p_max_email or v_rete >= p_max_rete then
    return false;
  end if;

  insert into public.richieste_link (impronta_email, impronta_rete)
  values (p_impronta_email, p_impronta_rete);

  return true;
end
$$;

revoke all on function public.consenti_richiesta_link(text, text, integer, integer) from public;
grant execute on function public.consenti_richiesta_link(text, text, integer, integer) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Pulizia notturna: toglie i residui di Auth mai confermati da più di p_ore.
-- Solo il backend (service_role) la può chiamare.
-- ---------------------------------------------------------------------------
create function public.pulisci_accessi_incompleti(p_ore integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rimossi integer;
begin
  delete from auth.users
   where email_confirmed_at is null
     and created_at < now() - make_interval(hours => p_ore);
  get diagnostics v_rimossi = row_count;
  return v_rimossi;
end
$$;

revoke all on function public.pulisci_accessi_incompleti(integer) from public, anon, authenticated;
grant execute on function public.pulisci_accessi_incompleti(integer) to service_role;
