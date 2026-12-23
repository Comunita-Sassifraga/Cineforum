# Sassifraga Film Club

Piattaforma web del Sassifraga Film Club (Ronco Canavese), di Comunità Sassifraga APS: la
comunità propone e vota i film delle serate (ogni mercoledì dal 20 gennaio al
30 giugno 2027) e, dopo ogni proiezione, chi era in sala dà un voto da 1 a 10.

Progetto: `docs/superpowers/specs/2026-12-03-cineforum-design.md`.
Piano: `docs/superpowers/plans/2026-12-03-cineforum.md`.
Base tecnica: la stessa di Wild-Working (Next.js, Supabase, Tailwind, Cloudflare).

## Comandi

```bash
npm install
npm run dev          # http://127.0.0.1:3000 (serve .env.local, vedi .env.local.example)
npm run typecheck
npm run lint
npm test             # richiede il database di prova, vedi sotto
```

Prova di fumo del sito pubblicato: `node strumenti/prova-fumo.mjs https://cineforum.sassifraga.org`.
A ogni pull request la CI esegue tipi, stile, test e la stessa prova sul Worker compilato.

Guasti, ritorno indietro e copie: `PUBBLICAZIONE.md` (§5b e §5d). Cosa manca: `docs/stato-lista.md`.

## Prove senza Docker

I test del database girano su un Postgres 16 locale con uno shim di Supabase
(`tests/setup/shim.sql`: ruoli `anon`, `authenticated`, `service_role`, schema
`auth`). Non partono GoTrue, PostgREST né Mailpit.

```bash
D=/var/tmp/cineforum-pg
sudo -u postgres /usr/lib/postgresql/16/bin/initdb -D $D --auth=trust -E UTF8
sudo -u postgres /usr/lib/postgresql/16/bin/pg_ctl -D $D -o '-p 54329 -k /tmp' -l $D/log start
psql -h 127.0.0.1 -p 54329 -U postgres -c "create database cineforum_test"
```

`TEST_DATABASE_URL` cambia l'indirizzo di prova. Prima della pubblicazione il
giro completo va fatto una volta anche con `npx supabase start` su una macchina
con Docker: l'invio delle email e i permessi dell'API non sono provati dallo shim.

## Prova completa con Docker (sul tuo computer)

Serve Docker Desktop (o Docker Engine) acceso. Parte tutto Supabase in locale:
database, accesso con link per email, API e **Mailpit**, la casella che cattura
le email di prova.

```bash
npm install
npx supabase@latest start        # la prima volta scarica le immagini (qualche minuto)
npx supabase@latest status -o env   # stampa gli indirizzi e le chiavi
cp .env.local.example .env.local
```

Nel file `.env.local` copia: `SUPABASE_URL` = `API_URL`, `SUPABASE_ANON_KEY` =
`ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` = `SERVICE_ROLE_KEY`; per
`CHIAVE_IMPRONTE_ACCESSO` e `CRON_SECRET` due stringhe lunghe a caso (per
esempio `openssl rand -hex 32`); `URL_APP=http://127.0.0.1:3000`.

```bash
npm run db:reset                 # applica tutte le migrazioni e i dati iniziali
npm run dev                      # http://127.0.0.1:3000
```

- Le email arrivano su Mailpit: <http://127.0.0.1:54324>.
- Per diventare amministratore: accedi una volta, poi
  `npx supabase@latest db query "insert into public.amministratori (utente_id) select id from auth.users where email = 'tua@email'"`
  (oppure dallo Studio, <http://127.0.0.1:54323>, sezione SQL Editor).
- Per spegnere: `npx supabase@latest stop`.

Il giro da controllare (lingue delle email, link, codice di sala, installazione
su telefono) è nell'elenco in fondo a `PUBBLICAZIONE.md`.

## Regole di chi modifica il database

- Ogni tabella nasce **chiusa**: nessun permesso a `anon` e `authenticated` finché
  una migration non lo concede, e RLS è sempre attiva.
- Le regole che dipendono dai dati (chiusura del voto, limiti, codice di presenza,
  controllo degli amministratori) sono funzioni SQL chiamate con `rpc()` con
  l'identità di chi è collegato; `lib/db/` ne è un involucro sottile.
- Nessun codice Supabase nel browser: le chiavi restano sul server.
