# Cineforum Ronco Canavese

Piattaforma web del cineforum di Ronco Canavese, di Comunità Sassifraga APS: la
comunità propone e vota i film delle serate (ogni 2 mercoledì dal 20 gennaio al
23 giugno 2027) e, dopo ogni proiezione, chi era in sala dà un voto da 1 a 10.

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

## Regole di chi modifica il database

- Ogni tabella nasce **chiusa**: nessun permesso a `anon` e `authenticated` finché
  una migration non lo concede, e RLS è sempre attiva.
- Le regole che dipendono dai dati (chiusura del voto, limiti, codice di presenza,
  controllo degli amministratori) sono funzioni SQL chiamate con `rpc()` con
  l'identità di chi è collegato; `lib/db/` ne è un involucro sottile.
- Nessun codice Supabase nel browser: le chiavi restano sul server.
