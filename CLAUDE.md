# Regole per chi lavora sul codice

- Parti da `docs/superpowers/specs/2026-12-03-cineforum-design.md`: è l'autorità.
- Test prima del codice. `npm test`, `npm run typecheck` e `npm run lint` devono passare prima di ogni commit.
- Nessun valore di limite scritto fuori da `config/` (`limits.ts`, `cineforum.ts`).
- Nessun valore visivo letterale nei componenti: solo i token di `config/tokens.ts`.
- Tutti i testi letti dalle persone stanno in `messages/<lingua>.json`, in tutte e 4 le lingue.
- Ogni tabella nasce chiusa (RLS, nessun permesso) e ogni permesso si concede in una migration.
- Prima di una funzione nuova leggi `docs/guida-nuove-app.md`; se cambia una voce, aggiorna `docs/stato-lista.md`.
- Una route o azione nuova va aggiunta a `tests/porte.test.ts`; un `catch` che va avanti chiama `registraErrore`.
- Mai un indirizzo email, di posta o di rete, in un log.
