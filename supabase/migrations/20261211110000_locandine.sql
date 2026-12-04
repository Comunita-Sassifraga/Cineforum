-- Locandine dei film, scaricate una volta da TMDB e servite dal nostro sito.
-- Tabella chiusa come le altre (RLS attiva, nessun permesso ad anon e
-- authenticated): le legge e le scrive solo il backend, e le pagine le
-- servono da /locandina/<film>. `dati` è l'immagine in base64.

create table public.locandine (
  film_id      uuid primary key references public.film (id) on delete cascade,
  tipo         text not null check (tipo in ('image/jpeg', 'image/png', 'image/webp')),
  dati         text not null check (char_length(dati) between 1 and 2000000),
  scaricata_il timestamptz not null default now()
);
alter table public.locandine enable row level security;

grant select, insert, update, delete on public.locandine to service_role;
