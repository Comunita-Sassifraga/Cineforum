# Pubblicazione del Sassifraga Film Club

Guida per mettere online `cineforum.sassifraga.org`. Niente di quanto segue è
stato fatto: l'app è completa e provata in locale, ma nessun servizio esterno è
stato toccato e nulla è stato inviato a GitHub.

Servizi: Supabase (database e accesso), Cloudflare (sito), Resend (email),
GitHub Actions (pulizia notturna).

## 1. Progetto Supabase di produzione

1. Crea un progetto nuovo (regione UE). Annota l'indirizzo, la chiave `anon` e
   la chiave `service_role`.
2. Collega la cartella e applica le migrazioni (tutte, in ordine, dalla `base`
   a `diritti`; le serate e i 10 film iniziali sono nella migrazione `dati_iniziali`):

   ```bash
   npx supabase link --project-ref <riferimento>
   npx supabase db push
   ```

3. Prima di `config push` correggi in `supabase/config.toml`:
   - `site_url = "https://cineforum.sassifraga.org"`
   - `additional_redirect_urls = ["https://cineforum.sassifraga.org"]`
   - `[auth.email.smtp]` attivo con Resend (punto 3), senza chiavi nel file: la
     password si legge da una variabile (`env(...)`).
4. Pubblica la configurazione dell'accesso, compresi i modelli delle email in
   quattro lingue (usano `{{ .Data.lingua }}`) e `otp_expiry = 900`:

   ```bash
   npx supabase config push
   ```

5. Nel pannello: Authentication → disattiva le iscrizioni con password; resta
   solo il link per email. Controlla che il limite orario delle email sia coerente
   con Resend.

## 2. Dominio e DNS

- Cloudflare → Workers → il worker `cineforum` → Custom domains →
  `cineforum.sassifraga.org`.
- Il DNS di `sassifraga.org` è su Aruba: aggiungi il record che Cloudflare
  indica (CNAME per il sottodominio) o delega il sottodominio a Cloudflare.

## 3. Mittente email (Resend)

- Aggiungi il dominio `cineforum.sassifraga.org` a Resend e
  inserisci nel DNS i record SPF, DKIM e (consigliato) DMARC che Resend elenca.
- Crea una chiave API e usala come password SMTP in Supabase.
- Mittente: `Sassifraga Film Club <noreply@cineforum.sassifraga.org>`.

## 4. Segreti sul sito (Cloudflare)

Non hanno il prefisso `NEXT_PUBLIC_`: il browser non parla mai con Supabase.

```bash
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_ANON_KEY
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put CHIAVE_IMPRONTE_ACCESSO   # stringa lunga e casuale
npx wrangler secret put CRON_SECRET               # stringa lunga e casuale
npx wrangler secret put TMDB_API_KEY              # facoltativa: locandine (vedi sotto)
```

`URL_APP` (`https://cineforum.sassifraga.org`) è una variabile, non un segreto.
La `service_role` non va mai in GitHub né in un file del repository.

Poi:

```bash
npm run cloudflare:build
npm run cloudflare:deploy
```

La build Cloudflare è stata provata: il programma pesa 2 365 KiB compressi, sotto
il limite di 3 MB del piano gratuito.

## 5. Pulizia notturna (GitHub Actions)

Nel repository, Settings → Secrets and variables → Actions:

- `URL_APP` = `https://cineforum.sassifraga.org` (deve iniziare con `https://`)
- `CRON_SECRET` = lo stesso valore del punto 4

L'azione `Pulizie notturne` parte da sola dal ramo principale (02:41 UTC);
puoi provarla con «Run workflow».

## 6. Primo amministratore

Accedi una volta dal sito con la tua email (così nasce la tua persona), poi in
Supabase → SQL Editor:

```sql
insert into public.amministratori (utente_id)
select id from auth.users where email = 'tua-email@esempio.org';
```

Dopo il prossimo accesso vedrai «Amministrazione». Per togliere il ruolo:
`delete from public.amministratori where utente_id = '<id>';`

## 7. Da decidere prima di aprire

- **Informativa privacy**: va estesa al Sassifraga Film Club (email, nome pubblico scelto,
  proposte, voti, valutazioni, presenze). Poi aggiorna `URL_INFORMATIVA_PRIVACY`
  in `config/limits.ts` se l'indirizzo cambia.
- **Orario e luogo** delle serate: si inseriscono dal pannello di amministrazione
  (campi ora di inizio e luogo di ogni serata) prima di annunciare il calendario.
- **Codice di sala**: l'amministratore lo mostra in sala nella finestra della
  serata; i partecipanti lo inseriscono dal telefono.

## 8. Controllo del giro vero (non ancora fatto)

Le prove automatiche usano un database con uno shim di Supabase, senza Docker.
Questi punti sono quindi **non verificati** e vanno provati una volta, meglio
prima in locale con `npx supabase start` su una macchina con Docker:

- [ ] arriva l'email con il link, nella lingua scelta (`.Data.lingua`), e il
      link scade dopo 15 minuti
- [ ] il link porta a `/auth/conferma` e la persona risulta connessa
- [ ] il cambio lingua aggiorna anche la lingua salvata della persona
- [ ] un amministratore vede la pagina e può approvare o rifiutare proposte, ritirare film,
      aprire una serata al voto, mostrare il codice di sala, rimuovere una persona
- [ ] voto e proposta funzionano da telefono e da computer, con le chiusure a 7
      giorni dalla serata
- [ ] codice di sala: tentativi sbagliati bloccati dopo 5 nell'ora
- [ ] valutazione 1–10 solo per chi è presente; classifica dopo 5 voti
- [ ] «Cancella il mio account» e il cambio del nome pubblico da Impostazioni
- [ ] installazione su telefono: Android («Installa app») e iPhone («Aggiungi a
      Home»), icona e nome corretti
- [ ] senza connessione si legge il calendario già aperto; le altre pagine
      mostrano la pagina di cortesia
- [ ] la pulizia notturna risponde con un conteggio

## 9. Aggiornare Next.js

Non unire alla cieca le richieste automatiche di Dependabot su `next`,
`@opennextjs/cloudflare` o `wrangler`. Con Next 16.5.0 il sito pubblicato dava
errore 500 (`e is not defined`); con la 16.4.6 (e la 16.3.4) funziona. Le falle di sicurezza segnalate fino a Next 16.4.4 sono chiuse dalla 16.4.6. Prima di aggiornare:
`npm run cloudflare:build`, poi `npx wrangler dev` e una richiesta a `/accedi`.
Se Dependabot segnala una falla di sicurezza in Next, vale la pena provare la
nuova versione con questa procedura, non ignorarla.

**Anteprime delle pull request.** Su ogni PR Cloudflare lancia `npx wrangler preview`.
Da Wrangler 4.171 il comando vuole il blocco `previews` in `wrangler.jsonc`
(senza, la compilazione riesce ma la pubblicazione dell'anteprima dà errore);
c'è già, con un indirizzo finto per `URL_APP`. L'anteprima non riceve i segreti
del sito: dice solo se il programma si avvia.

## Locandine dei film (facoltativo)

Le locandine vengono da [TMDB](https://www.themoviedb.org), si scaricano **una volta sola** e poi si servono dal nostro dominio (`/locandina/<film>`): i visitatori non parlano mai con TMDB.

1. Crea un account gratuito su themoviedb.org → Impostazioni → API → richiedi una chiave per uso non commerciale (associazione, sito senza scopo di lucro).
2. Copia la **API Key** (32 caratteri) oppure il **token «API Read Access»** (lungo): vanno bene entrambi.
3. Mettila come segreto `TMDB_API_KEY` su Cloudflare (Workers → cineforum → Settings → Variables and Secrets) e, per provare in locale, in `.env.local`.
4. In **Amministrazione → Film approvati** c'è il pulsante «Cerca locandina» (o «Aggiorna locandina»). Quando approvi una proposta nuova, la locandina si cerca da sola.

Senza chiave, o se TMDB non trova il film, il sito funziona lo stesso senza locandina. La citazione di TMDB sta nel piè di pagina: va tenuta (è la condizione d'uso di TMDB).

### Proporre un film con il solo titolo

Chi propone scrive il titolo, sceglie il film giusto tra i risultati di TMDB e **anno, paese, trama e locandina arrivano da soli** (la trama in italiano, al massimo 50 parole). Senza `TMDB_API_KEY`, o se TMDB non trova il film, si scrivono titolo e anno a mano. Lo stesso film non si può proporre due volte finché è in attesa o approvato.
