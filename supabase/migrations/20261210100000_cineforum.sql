-- Cineforum: film, serate, voti, presenze, valutazioni.
-- Ogni tabella è chiusa (RLS attiva, nessun permesso ad anon e authenticated):
-- si legge dalle viste pubbliche e si scrive solo con le funzioni, che girano
-- come l'utente autenticato e fanno i controlli (migration successive).

create table public.film (
  id                uuid primary key default gen_random_uuid(),
  titolo            text not null check (char_length(titolo) between 1 and 120),
  anno              smallint not null check (anno between 1888 and 2100),
  paese             text not null check (char_length(paese) between 1 and 80),
  motivazione       text not null check (char_length(motivazione) between 1 and 500),
  categoria         text not null check (categoria in ('montagna', 'mondo', 'bambini')),
  link              text check (char_length(link) <= 300),
  stato             text not null default 'in_attesa'
                      check (stato in ('in_attesa', 'approvato', 'rifiutato', 'ritirato')),
  proposto_da       uuid references public.utenti (id) on delete set null,
  mostra_nome       boolean not null default false,
  ordine_iniziale   int,
  creato_il         timestamptz not null default now()
);
alter table public.film enable row level security;

create table public.serate (
  id                 uuid primary key default gen_random_uuid(),
  data               date not null unique,
  ora_inizio         time,
  luogo              text,
  votabile           boolean not null,
  film_assegnato_id  uuid references public.film (id) on delete set null
);
alter table public.serate enable row level security;

create table public.voti_serata (
  utente_id  uuid not null references public.utenti (id) on delete cascade,
  serata_id  uuid not null references public.serate (id) on delete cascade,
  film_id    uuid not null references public.film (id) on delete cascade,
  votato_il  timestamptz not null default now(),
  primary key (utente_id, serata_id)
);
alter table public.voti_serata enable row level security;

create table public.codici_presenza (
  serata_id  uuid primary key references public.serate (id) on delete cascade,
  codice     text not null check (char_length(codice) between 4 and 12)
);
alter table public.codici_presenza enable row level security;

create table public.presenze (
  utente_id  uuid not null references public.utenti (id) on delete cascade,
  serata_id  uuid not null references public.serate (id) on delete cascade,
  registrata_il timestamptz not null default now(),
  primary key (utente_id, serata_id)
);
alter table public.presenze enable row level security;

create table public.valutazioni (
  utente_id  uuid not null references public.utenti (id) on delete cascade,
  serata_id  uuid not null references public.serate (id) on delete cascade,
  film_id    uuid not null references public.film (id) on delete cascade,
  voto       smallint not null check (voto between 1 and 10),
  valutata_il timestamptz not null default now(),
  primary key (utente_id, serata_id)
);
alter table public.valutazioni enable row level security;

create index voti_serata_per_film on public.voti_serata (serata_id, film_id);
create index valutazioni_per_film on public.valutazioni (film_id);

-- ---------------------------------------------------------------------------
-- Viste pubbliche: elenco fisso di colonne, girano come il proprietario
-- (security_invoker = false) così leggono le tabelle chiuse ma mostrano solo
-- ciò che è pubblico.
-- ---------------------------------------------------------------------------

-- Solo i film approvati. Il nome del proponente solo se lo ha voluto.
create view public.film_pubblici
with (security_invoker = false) as
select f.id, f.titolo, f.anno, f.paese, f.motivazione, f.categoria, f.link,
       case when f.mostra_nome then u.nome_pubblico end as nome_proponente
from public.film f
left join public.utenti u on u.id = f.proposto_da
where f.stato = 'approvato';

-- Quanti voti ha ogni film in ogni serata. Mai chi ha votato.
create view public.conteggi_voti_serata
with (security_invoker = false) as
select serata_id, film_id, count(*) as voti
from public.voti_serata
group by serata_id, film_id;

-- Media e numero delle valutazioni per film. Mai le valutazioni singole.
create view public.classifica_pubblica
with (security_invoker = false) as
select film_id, round(avg(voto)::numeric, 2) as media, count(*) as valutazioni
from public.valutazioni
group by film_id;

-- Le serate si leggono per intero (data, ora, luogo, film assegnato): nulla di personale.
create view public.serate_pubbliche
with (security_invoker = false) as
select id, data, ora_inizio, luogo, votabile, film_assegnato_id
from public.serate;

grant select on public.film_pubblici, public.conteggi_voti_serata,
                public.classifica_pubblica, public.serate_pubbliche
  to anon, authenticated;
