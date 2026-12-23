# Pubblicazione del Sassifraga Film Club

Guida alla pubblicazione di `cineforum.sassifraga.org`. Il sito è online da
dicembre 2026: i passi 1-6 servono per rifarlo da capo o controllarlo. Cosa manca
ancora è in `docs/stato-lista.md`.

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
  inserisci nel DNS i record SPF, DKIM e DMARC che Resend elenca. Senza DMARC
  chiunque può scrivere fingendosi il dominio. Per iniziare basta un record TXT
  `_dmarc.cineforum.sassifraga.org` con `v=DMARC1; p=none; rua=mailto:info@sassifraga.org`;
  dopo qualche settimana senza problemi, `p=quarantine`.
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
npx wrangler secret put RESEND_API_KEY            # la stessa chiave dell'SMTP: avviso prima delle serate (§5c)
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
puoi provarla con «Run workflow». Ogni notte toglie:

- gli accessi mai completati (richieste di link mai aperte da più di 24 ore);
- gli account senza accessi da `MESI_INATTIVITA_ACCOUNT` mesi (24, in
  `config/limits.ts`), con gli stessi effetti di «Cancella il mio account».
  Gli amministratori non si cancellano. L'ultimo accesso si aggiorna a ogni
  visita di chi è collegato (al più una volta al giorno), non solo quando si
  apre il link. Se cambi il periodo, cambia anche l'informativa privacy.

**Effetto collaterale utile.** La pulizia scrive nel database ogni notte, e
Supabase mette in pausa i progetti del piano gratuito con poca attività in una
settimana (<https://supabase.com/docs/guides/platform/free-project-pausing>):
finché l'azione gira, il progetto non dovrebbe fermarsi. Due cose da sapere:
senza i segreti `URL_APP` e `CRON_SECRET` l'azione fallisce e non protegge; e
GitHub spegne le azioni pianificate dei repository pubblici senza attività da
60 giorni (controlla le regole attuali): se capita, basta riattivarla da
Actions.

## 5c. Avviso per email prima di ogni serata

Il giorno in cui chiude il voto (7 giorni prima della serata) l'azione
`.github/workflows/avvisi.yml` chiama `/api/mestieri/avvisi`, che dalle 9:00 di
Roma scrive a tutte le persone con l'interruttore acceso (Impostazioni → «Avviso
prima della serata», acceso di partenza): il film scelto, data, **21:00**, luogo
con mappa e il collegamento per spegnere gli avvisi. Una sola email per persona
e per serata (registro `avvisi_serata_inviati`); se un invio fallisce, quella
persona viene rimessa in coda e riprova alla chiamata successiva (due al giorno,
l'ora legale cambia l'orario UTC). Servono:

- `npx wrangler secret put RESEND_API_KEY` (la stessa chiave dell'SMTP) e un
  nuovo deploy;
- `URL_APP` e `CRON_SECRET` in GitHub, come per le pulizie;
- la migrazione `20261212090000_avvisi_serata.sql` (`db push --remote`): mette
  21:00 su tutte le serate. Attenzione: la finestra del codice di presenza parte
  all'ora d'inizio, quindi da ora si apre alle 21:00 e non più a mezzanotte.

Resend gratuito: 100 email al giorno e 3000 al mese. Con più di 100 iscritte
l'avviso non arriva a tutte nello stesso giorno: serve il piano a pagamento o
meno persone. Prova a mano: `curl -H "Authorization: Bearer $CRON_SECRET" \
https://cineforum.sassifraga.org/api/mestieri/avvisi` (risponde con i conteggi;
spedisce davvero solo se oggi è il giorno giusto).

## 5b. Copie di sicurezza

Il piano gratuito di Supabase non è pensato per tenere copie scaricabili: la
documentazione consiglia di esportare i dati con il comando `db dump` e di
tenere copie fuori da Supabase
(<https://supabase.com/docs/guides/database/backups>). Da fare almeno una
volta al mese, e prima di ogni migrazione importante, dal tuo computer:

```bash
npx --yes supabase@latest login
npx --yes supabase@latest link --project-ref olrscqrgmkufahfksmdp
npx --yes supabase@latest db dump --linked --data-only -f dati-AAAA-MM-GG.sql
```

(`db dump` di solito usa Docker.) Il file contiene indirizzi email e voti:
tienilo nel Drive dell'organizzazione con accesso limitato, **mai nel
repository** (è pubblico) e cancella le copie vecchie (tienine al massimo 3
mesi, e dillo nell'informativa). Una copia automatica con GitHub Actions è
possibile, ma solo se salva in un posto privato: in un repository pubblico
anche un file cifrato sarebbe scaricabile da chiunque abbia un account GitHub.
Una copia che non hai mai provato a ripristinare è una scommessa. Caricata così
com'è si ferma sui doppioni, perché le migrazioni mettono già serate e film: lo
script svuota prima, e fa tutto in una transazione. Prova sul tuo computer, con Docker
e `psql` (su Windows: da WSL o Git Bash):

```bash
npx supabase@latest start && npm run db:reset
strumenti/ripristina-dati.sh dati-AAAA-MM-GG.sql postgresql://postgres:postgres@127.0.0.1:54322/postgres
npx supabase@latest stop --no-backup     # toglie dal computer i dati veri
```

Alla fine lo script stampa quante righe ha ogni tabella: confrontale con quelle del
sito e annota la data della prova. Lo script è stato provato su Postgres 16 con dati
finti, non ancora con una copia vera di Supabase.

## 5d. Quando qualcosa si rompe

**Come te ne accorgi.** `Sorveglianza` prova il sito ogni mezz'ora e dopo ogni
pubblicazione; se fallisce, o se falliscono gli avvisi o le pulizie, `Allarmi` apre
una segnalazione (issue) e GitHub scrive a chi segue la repo: **Watch → All activity**.
Gli orari di GitHub possono slittare di ore, quindi serve anche un servizio esterno
(per esempio UptimeRobot) su `https://cineforum.sassifraga.org/api/salute`: 200 va bene, 503 no.

**Cosa guardare.** Cloudflare → Workers → `cineforum` → Observability. Gli errori gestiti
sono righe JSON con `"livello":"errore"` e `dove` (`accesso.invio`, `serata.vota`,
`mestieri.avvisi`…). La pagina d'errore mostra un codice: è il `digest` nel registro.

**Tornare alla versione precedente** (il guasto è iniziato con una pubblicazione):

```bash
npx wrangler deployments list
npx wrangler rollback            # torna alla versione prima; oppure: rollback <id>
```

Oppure dal pannello: `cineforum` → Deployments. Poi annulla la modifica anche su
GitHub (**Revert** nella pull request), altrimenti la prossima pubblicazione riporta il
guasto. Il database **non** torna indietro: una migrazione sbagliata si corregge con una
migrazione nuova. Perciò le migrazioni si applicano prima del codice che le usa, e
una colonna si toglie solo quando nessuna versione in uso la legge.

**Una chiave è uscita** (chat, log, repo): si sostituisce subito dove è nata (Supabase,
Resend, TMDB), poi `npx wrangler secret put NOME`. `RESEND_API_KEY` va cambiata anche come
password SMTP in Supabase; `CRON_SECRET` anche nei segreti di GitHub.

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
