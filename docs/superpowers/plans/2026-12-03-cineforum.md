# Cineforum Ronco Canavese: piano di realizzazione

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Obiettivo:** una web app multilingue (it, fr, en, es), da telefono o computer, in cui la comunità propone e vota i film di 8 serate del cineforum e, dopo ogni proiezione, chi era in sala dà un voto da 1 a 10 per una classifica generale.

**Architettura:** stessa base di Wild-Working (Next.js App Router, Supabase con accesso via link email, RLS chiusa di default, Cloudflare). Le regole (calendario, chiusura del voto, esito di una serata, classifica) sono funzioni pure in `lib/`, testate senza database; i dati e i permessi stanno nel database e si provano con i test sulle regole di accesso. Tutto il codice che parla con Supabase sta solo in `lib/db/`.

**Tecnologie:** Next.js 16, React 19, Supabase (`@supabase/ssr`, `@supabase/supabase-js`), Tailwind 4, Vitest, OpenNext per Cloudflare, Node 24, Docker per Supabase in locale.

**Spec:** `claude/cineforum_design_2026-12-03.md` nel Project; nel repo andrà in `docs/superpowers/specs/2026-12-03-cineforum-design.md`. Base di partenza da copiare e snellire: repo `Comunita-Sassifraga/Wild-Working` (letto solo in parte: chi esegue legge i file indicati prima di copiarli).

## Vincoli globali

- Serate: ogni 2 mercoledì dal 2027-01-20 al 2027-06-30, quindi 12: 2027-01-20, 02-03, 02-17, 03-03, 03-17, 03-31, 04-14, 04-28, 05-12, 05-26, 06-09, 06-23. Fuso `Europe/Rome`.
- Il voto decide le prime 8 serate (fino al 2027-04-28); le ultime 4 sono "da decidere" finché l'amministratore non le apre al voto.
- Il voto su una serata chiude alle 00:00 (Europe/Rome) del giorno che cade 7 giorni di calendario prima; un voto a testa per serata, cambiabile fino alla chiusura.
- Un film si proietta una sola volta. Massimo 3 proposte a testa. Una proposta nuova è votabile solo dopo approvazione dell'amministratore.
- Valutazione: intero da 1 a 10, solo per chi ha inserito il codice di presenza; modificabile fino alla fine del 7° giorno dopo la serata. Classifica: un film con meno di 5 valutazioni è "pochi voti". Mai visibili i voti singoli.
- Lingue: `it` (lingua di partenza), `fr`, `en`, `es`; ogni testo esiste in tutte e 4; i contenuti scritti dalle persone non si traducono.
- Accesso: chiunque con un'email; amministratori da elenco in configurazione `EMAIL_AMMINISTRATORI`.
- Come Wild-Working: nessun codice Supabase nel browser, variabili d'ambiente senza prefisso `NEXT_PUBLIC_`, un solo cookie di sessione, tabelle chiuse di default con RLS, nessun valore di limite scritto fuori da `config/`.
- Dominio di pubblicazione da confermare: si assume `cineforum.sassifraga.org` (mia scelta).

## Cosa va controllato anche se la spec non lo dice

1. Lo stesso film in testa in due serate: va alla prima, la seconda passa al successivo. → Task 5.
2. Chiusura del voto sul bordo: un istante prima / esattamente alla chiusura, e il cambio dell'ora legale (28 marzo 2027). → Task 3 e 7.
3. Film ritirato dall'amministratore dopo aver vinto o preso voti: i voti restano ma non contano, il programma si ricalcola. → Task 5 e 6.
4. Codice di presenza usato nel giorno sbagliato, per un'altra serata, o provato a indovinare. → Task 8.
5. Lingua del browser non supportata, cookie con valore non valido, testo mancante in una lingua: si torna all'italiano e un test fallisce se manca una chiave. → Task 2.

Limite noto, non risolto dal piano: una persona può creare più account con alias di una stessa casella (`nome+1@…`). Lo limita solo il tetto di richieste per rete (`MAX_LINK_PER_RETE_ORA`); l'amministratore può rimuovere utenti e voti (Task 11).

## Struttura dei file

```
config/cineforum.ts         costanti del cineforum (unica fonte di verità)
config/limits.ts            da Wild-Working, snellito (link, sessione, codice)
lib/calendario.ts           date delle serate, chiusura del voto, finestre di tempo
lib/i18n.ts                 lingue, scelta della lingua, accesso ai testi
lib/voto/programma.ts       esito del voto: quale film in quale serata
lib/classifica.ts           media e ordine della classifica
lib/auth/*                  copia di Wild-Working (accesso, cookie, impronte, ruoli, sessione)
lib/db/*                    client, server, servizio, proxy (copia); film, voti, presenze, valutazioni, serate, utenti
messages/{it,fr,en,es}.json tutti i testi letti dalle persone
supabase/migrations/        schema, RLS, viste, dati iniziali
app/                        pagine: calendario, serata, proponi, classifica, accedi, impostazioni, amministrazione
tests/                      un file per area, come in Wild-Working
```

---

### Task 1: Base del progetto da Wild-Working

**Files:**
- Create dal repo vuoto: `package.json`, `tsconfig.json`, `next.config.ts`, `open-next.config.ts`, `wrangler.jsonc`, `postcss.config.mjs`, `tailwind.config.ts`, `eslint.config.mjs`, `vitest.config.mts`, `proxy.ts`, `.env.local.example`, `.gitignore`, `config/limits.ts`, `config/tokens.ts`, `lib/env.ts`, `lib/auth/*`, `lib/db/{client,server,servizio,proxy}.ts`, `lib/dates.ts`, `app/{layout.tsx,globals.css,font.ts,fonts/}`, `components/`, `supabase/{config.toml,templates/}`, `supabase/migrations/*_base.sql`, `*_utenti.sql`, `*_accesso.sql`, `tests/{setup/,accesso.test.ts,tokens.test.ts}`, `README.md`, `CLAUDE.md`
- Modify: nome del pacchetto in `package.json` a `cineforum`; `EMAIL_MITTENTE` e `URL_APP` in `config/limits.ts`.

**Interfaces:**
- Produces: `config/limits.ts` esporta `VALIDITA_LINK_MINUTI`, `DURATA_SESSIONE_GIORNI`, `MAX_LINK_PER_EMAIL_ORA`, `MAX_LINK_PER_RETE_ORA`, `MAX_TENTATIVI_CODICE_ORA = 5`, `FUSO_ORARIO = "Europe/Rome"`, `EMAIL_MITTENTE`, `URL_APP`; `lib/db/servizio.ts` il client con ruolo di servizio, solo server.

- [ ] **Step 1:** Leggi in Wild-Working i file elencati sopra e copiali nel repo Cineforum, togliendo tutto ciò che parla di sedi, prenotazioni, abitanti, attività, iscrizioni, codici invito e promemoria. Tieni le migration `base`, `utenti`, `accesso` e la tabella dei limiti di richieste; elimina da `utenti` le colonne che servono solo a Wild-Working.
- [ ] **Step 2:** Porta in `lib/` solo la pulizia delle richieste di accesso mai aperte (`lib/pulizie.ts` di Wild-Working, la parte `ORE_RICHIESTE_INCOMPLETE`) e agganciala a un job pianificato in `wrangler.jsonc`.
- [ ] **Step 3:** Esegui `npm install`, `npx supabase start`, `npm run db:reset`, `npm run db:types`.
- [ ] **Step 4:** Esegui `npm run typecheck && npm run lint && npx vitest run tests/accesso.test.ts tests/tokens.test.ts`. Atteso: tutto passa.
- [ ] **Step 5:** Commit "base del progetto da Wild-Working".

### Task 2: Lingue

**Files:**
- Create: `config/cineforum.ts` (per ora solo `LINGUE` e `LINGUA_BASE`, il Task 3 aggiunge il resto), `lib/i18n.ts`, `messages/it.json`, `messages/fr.json`, `messages/en.json`, `messages/es.json`, `components/SelettoreLingua.tsx`, `supabase/templates/accesso.html` (un solo modello con rami per lingua)
- Modify: `lib/messaggi.ts` della base, sostituito da `lib/i18n.ts`; `app/layout.tsx` (attributo `lang`)
- Test: `tests/i18n.test.ts`

**Interfaces:**
- Produces: `type Lingua = "it" | "fr" | "en" | "es"`; `LINGUE: readonly Lingua[]` e `LINGUA_BASE: Lingua` in `config/cineforum.ts`; `sceglieLingua(acceptLanguage: string | null, cookie: string | undefined): Lingua`; `messaggi(lingua: Lingua): Messaggi` con `Messaggi` ricavato dalla forma di `it.json`.

- [ ] **Step 1: test**
  - `ogni chiave di it.json esiste in fr, en, es e viceversa` (confronto ricorsivo delle chiavi; elenca le chiavi mancanti nel messaggio d'errore).
  - `nessun testo è vuoto in nessuna lingua`.
  - `sceglieLingua("fr-CA,fr;q=0.9,en;q=0.8", undefined) === "fr"`; `sceglieLingua("de-DE,de;q=0.9", undefined) === "it"` [RF5]; `sceglieLingua("fr", "es") === "es"` (il cookie vince); `sceglieLingua("fr", "xx") === "fr"` [RF5]; `sceglieLingua(null, undefined) === "it"`.
- [ ] **Step 2:** Esegui `npx vitest run tests/i18n.test.ts`. Atteso: FAIL, moduli mancanti.
- [ ] **Step 3:** Implementa `sceglieLingua` e `messaggi` in `lib/i18n.ts`; scrivi i 4 file dei testi per le sole schermate di base (accesso, intestazione, selettore); la lingua scelta si salva in un cookie `lingua` non sensibile, durata 1 anno. Il selettore è un modulo che imposta il cookie e ricarica. Le traduzioni fr, en, es le scrivi tu e le segni come "da rivedere" nel README.
- [ ] **Step 4:** Nel modello email, scegli il ramo con `{{ if eq .Data.lingua "fr" }}`; la lingua si passa come dato utente alla richiesta del link. Verifica a mano in Mailpit (`http://127.0.0.1:54324`) una email per lingua.
- [ ] **Step 5:** Esegui `npx vitest run tests/i18n.test.ts`. Atteso: PASS. Commit.

### Task 3: Calendario e regole del tempo

**Files:**
- Create: `lib/calendario.ts`
- Modify: `config/cineforum.ts` (creato nel Task 2)
- Test: `tests/calendario.test.ts`

**Interfaces:**
- Produces in `config/cineforum.ts`: `PRIMA_SERATA = "2027-01-20"`, `PASSO_GIORNI = 14`, `ULTIMA_DATA = "2027-06-30"`, `SERATE_VOTATE = 8`, `GIORNI_CHIUSURA_VOTO = 7`, `MAX_PROPOSTE_PER_PERSONA = 3`, `MIN_VOTI_CLASSIFICA = 5`, `GIORNI_MODIFICA_VALUTAZIONE = 7`, `VOTO_MIN = 1`, `VOTO_MAX = 10`.
- Produces in `lib/calendario.ts` (date come stringhe `"YYYY-MM-DD"`, istanti come `Date`): `generaDateSerate(prima: string, passoGiorni: number, ultima: string): string[]`; `chiusuraVoto(dataSerata: string): Date`; `votoAperto(dataSerata: string, adesso: Date): boolean`; `finestraCodice(dataSerata: string, oraInizio: string | null): { da: Date; a: Date }`; `fineModificaValutazione(dataSerata: string): Date` (istante esclusivo).

- [ ] **Step 1: test**
  - `generaDateSerate("2027-01-20", 14, "2027-06-30")` è esattamente l'elenco delle 12 date dei vincoli globali; ogni data è un mercoledì.
  - `chiusuraVoto("2027-01-20").toISOString() === "2027-01-12T23:00:00.000Z"`; `chiusuraVoto("2027-03-31")` → `"2027-03-23T23:00:00.000Z"`; `chiusuraVoto("2027-04-14")` → `"2027-04-06T22:00:00.000Z"`; `chiusuraVoto("2027-04-03")` → `"2027-03-26T23:00:00.000Z"` (si sottraggono 7 giorni di calendario, non 168 ore, a cavallo dell'ora legale del 28 marzo) [RF2].
  - `votoAperto("2027-01-20", new Date("2027-01-12T22:59:59.999Z")) === true` e a `"2027-01-12T23:00:00.000Z"` è `false` [RF2].
  - `finestraCodice("2027-01-20", "21:00")` → `da "2027-01-20T20:00:00.000Z"`, `a "2027-01-20T22:59:59.999Z"`; con `null` → `da "2027-01-19T23:00:00.000Z"`.
  - `fineModificaValutazione("2027-01-20").toISOString() === "2027-01-27T23:00:00.000Z"`; `("2027-03-17")` → `"2027-03-24T23:00:00.000Z"`.
- [ ] **Step 2:** Esegui `npx vitest run tests/calendario.test.ts`. Atteso: FAIL.
- [ ] **Step 3:** Implementa in `lib/calendario.ts` partendo dalle funzioni di fuso di `lib/dates.ts` (Intl con `Europe/Rome`); nessuna libreria nuova.
- [ ] **Step 4:** Rilancia i test. Atteso: PASS. Commit.

### Task 4: Schema, permessi e dati iniziali

**Files:**
- Create: `supabase/migrations/20261210100000_cineforum.sql`, `supabase/migrations/20261210110000_dati_iniziali.sql`, `lib/db/types.ts` (rigenerato)
- Test: `tests/rls.test.ts`

**Interfaces:**
- Produces (tabelle, tutte con RLS attiva e nessun permesso a `anon` e `authenticated`): `serate(id uuid pk, data date unique, ora_inizio time null, luogo text null, votabile boolean not null, film_assegnato_id uuid null)`; `film(id uuid pk, titolo text, anno smallint, paese text, motivazione text, categoria text check in ('montagna','mondo','bambini'), link text null, stato text check in ('in_attesa','approvato','rifiutato','ritirato'), proposto_da uuid null, mostra_nome boolean, ordine_iniziale int)`; `voti_serata(utente_id, serata_id, film_id, pk(utente_id, serata_id))`; `codici_presenza(serata_id pk, codice text)`; `presenze(utente_id, serata_id, pk)`; `valutazioni(utente_id, serata_id, film_id, voto smallint check between 1 and 10, pk(utente_id, serata_id))`. Viste con elenco fisso di colonne, `security_invoker = false`: `film_pubblici` (solo `approvato`, con nome del proponente solo se `mostra_nome`), `conteggi_voti_serata(serata_id, film_id, voti)`, `classifica_pubblica(film_id, media, valutazioni)`.

- [ ] **Step 1: test** (in `tests/rls.test.ts`, stile di Wild-Working): `anon e authenticated non leggono né scrivono nessuna tabella`; `film_pubblici non mostra i film in_attesa e non rivela proposto_da`; `conteggi_voti_serata non rivela chi ha votato`; `classifica_pubblica non rivela le valutazioni singole`; `un'unica riga di voto per (utente, serata)`.
- [ ] **Step 2:** Esegui `npm run db:reset && npx vitest run tests/rls.test.ts`. Atteso: FAIL.
- [ ] **Step 3:** Scrivi la migration dello schema e delle viste. Nella migration dei dati iniziali inserisci le 12 serate (le prime 8 con `votabile = true`) e i 10 film, già `approvato`, con `ordine_iniziale` da 1 a 10. Assegnazione iniziale (mia scelta): 20 gen *Il vento fa il suo giro*; 3 feb *Io capitano*; 17 feb *Kirikù e la strega Karabà*; 3 mar *Le otto montagne*; 17 mar *Persepolis*; 31 mar *Heidi* (2015); 14 apr *Timbuktu*; 28 apr *Il mio vicino Totoro*; restano senza serata *Wadjda* e *Cafarnao*. Anno, paese e motivazione di ciascun film: li compili tu in italiano, brevi.
- [ ] **Step 4:** `npm run db:reset && npm run db:types && npx vitest run tests/rls.test.ts`. Atteso: PASS. Commit.

### Task 5: Esito del voto

**Files:**
- Create: `lib/voto/programma.ts`, `lib/db/programma.ts`
- Test: `tests/programma.test.ts`

**Interfaces:**
- Produces: tipi `SerataIn = { id: string; data: string; votabile: boolean; filmAssegnatoId: string | null }`, `FilmIn = { id: string; ordineIniziale: number; stato: "in_attesa" | "approvato" | "rifiutato" | "ritirato" }`, `VotoIn = { serataId: string; filmId: string }`, `VoceProgramma = { serataId: string; filmId: string | null; conteggi: Record<string, number> }`; `calcolaProgramma(serate: SerataIn[], film: FilmIn[], voti: VotoIn[]): VoceProgramma[]`; in `lib/db/programma.ts`: `leggiProgramma(): Promise<VoceProgramma[]>`.

Regole: le serate si esaminano in ordine di data; contano solo i film `approvato`; vince il film con più voti; con zero voti resta `filmAssegnatoId` (se è ancora `approvato`, altrimenti il primo film non ancora vinto per `ordineIniziale`); a parità vince il film con `ordineIniziale` più basso; un film già vinto in una serata precedente è escluso dalle successive; una serata non `votabile` e senza assegnazione ha `filmId: null`.

- [ ] **Step 1: test**
  - `vince il film con più voti`; `zero voti: resta il film assegnato`; `parità: vince l'ordineIniziale più basso`.
  - `lo stesso film in testa in due serate va alla prima e la seconda passa al successivo` [RF1].
  - `un film ritirato non conta: i suoi voti restano ma la serata passa al successivo; se era l'assegnato e non ha voti, passa al primo non ancora vinto` [RF3].
  - `una serata non votabile senza assegnazione ha filmId null`.
- [ ] **Step 2:** Esegui `npx vitest run tests/programma.test.ts`. Atteso: FAIL.
- [ ] **Step 3:** Implementa `calcolaProgramma` come funzione pura; `leggiProgramma` legge serate, film e voti con il client di servizio e la chiama.
- [ ] **Step 4:** Rilancia. Atteso: PASS. Commit.

### Task 6: Proposte e moderazione

**Files:**
- Create: `lib/db/film.ts`, `lib/film-validazione.ts`
- Test: `tests/proposte.test.ts`

**Interfaces:**
- Consumes: `MAX_PROPOSTE_PER_PERSONA`, tabella `film`.
- Produces: `validaProposta(input: PropostaIn): { ok: true; valore: PropostaIn } | { ok: false; errori: Record<string, string> }` con `PropostaIn = { titolo: string; anno: number; paese: string; motivazione: string; categoria: "montagna" | "mondo" | "bambini"; link?: string; mostraNome: boolean }`; `proponiFilm(utenteId: string, input: PropostaIn): Promise<{ ok: true; filmId: string } | { ok: false; motivo: "limite" | "non_valido" }>`; `decidiFilm(amministratoreId: string, filmId: string, decisione: "approva" | "rifiuta" | "ritira"): Promise<void>` (solo amministratori).

- [ ] **Step 1: test**
  - `validaProposta`: titolo 1–120 caratteri, anno 1895–2027, paese e motivazione non vuoti (motivazione ≤ 500), categoria tra le tre, link solo `http(s)://`; ogni campo non valido produce l'errore con il suo nome.
  - `la quarta proposta della stessa persona è rifiutata con motivo "limite"`; `le proposte rifiutate contano nel limite`.
  - `una proposta nuova nasce in_attesa e non compare in film_pubblici`; `approva la rende visibile`; `ritira un film già approvato lo toglie da film_pubblici`; `un non amministratore non può decidere` [RF3].
- [ ] **Step 2:** Esegui `npx vitest run tests/proposte.test.ts`. Atteso: FAIL.
- [ ] **Step 3:** Implementa le tre funzioni; l'identità di amministratore si verifica con `lib/auth/ruoli.ts` adattato a `EMAIL_AMMINISTRATORI`; `ordine_iniziale` delle proposte nuove = massimo esistente + 1.
- [ ] **Step 4:** Rilancia. Atteso: PASS. Commit.

### Task 7: Voto sulle serate

**Files:**
- Create: `lib/db/voti.ts`
- Test: `tests/voti.test.ts`

**Interfaces:**
- Consumes: `votoAperto` (Task 3).
- Produces: `votaSerata(utenteId: string, serataId: string, filmId: string, adesso: Date): Promise<{ ok: true } | { ok: false; motivo: "chiuso" | "serata_non_votabile" | "film_non_votabile" }>`; `ritiraVoto(utenteId: string, serataId: string, adesso: Date): Promise<{ ok: boolean }>`; `mioVoto(utenteId: string, serataId: string): Promise<string | null>`.

- [ ] **Step 1: test**
  - `un voto a testa per serata: votare di nuovo cambia il film` (una sola riga).
  - `un istante prima della chiusura il voto è accettato, alla chiusura è rifiutato con "chiuso"` [RF2].
  - `una serata non votabile rifiuta con "serata_non_votabile"`; `un film in_attesa o ritirato rifiuta con "film_non_votabile"`.
  - `si può votare lo stesso film in due serate diverse` (l'esclusione la fa il Task 5).
  - `ritiraVoto dopo la chiusura è rifiutato`.
- [ ] **Step 2:** Esegui `npx vitest run tests/voti.test.ts`. Atteso: FAIL.
- [ ] **Step 3:** Implementa con un upsert sulla chiave `(utente_id, serata_id)`; l'ora arriva sempre come parametro `adesso`, mai letta dentro la funzione.
- [ ] **Step 4:** Rilancia. Atteso: PASS. Commit.

### Task 8: Codice di presenza e valutazioni

**Files:**
- Create: `lib/db/presenze.ts`, `lib/db/valutazioni.ts`
- Test: `tests/presenze.test.ts`, `tests/valutazioni.test.ts`

**Interfaces:**
- Consumes: `finestraCodice`, `fineModificaValutazione`, `MAX_TENTATIVI_CODICE_ORA`, `leggiProgramma`.
- Produces: `generaCodicePresenza(amministratoreId: string, serataId: string): Promise<string>` (6 caratteri maiuscoli da un alfabeto senza `0 O 1 I L`, riusa il codice se già esiste); `inserisciCodice(utenteId: string, serataId: string, codice: string, adesso: Date): Promise<{ ok: true } | { ok: false; motivo: "codice_errato" | "fuori_orario" | "troppi_tentativi" }>`; `valutaFilm(utenteId: string, serataId: string, voto: number, adesso: Date): Promise<{ ok: true } | { ok: false; motivo: "non_presente" | "voto_non_valido" | "chiusa" }>` (salva `film_id` = film del programma per quella serata al momento del voto).

- [ ] **Step 1: test (presenze)**
  - `il codice giusto nella finestra crea la presenza`; `il codice di un'altra serata è "codice_errato"` [RF4]; `il giorno dopo le 23:59 è "fuori_orario"`; `prima dell'ora d'inizio è "fuori_orario"` [RF4].
  - `il sesto tentativo sbagliato nella stessa ora è "troppi_tentativi" anche con il codice giusto` [RF4].
  - `un non amministratore non può generare il codice`.
- [ ] **Step 2: test (valutazioni)**
  - `senza presenza: "non_presente"`; `voti 0, 11, 7.5 e NaN: "voto_non_valido"`; `1 e 10 accettati`.
  - `si può cambiare il voto fino a un istante prima di fineModificaValutazione; dopo è "chiusa"`.
  - `il film salvato è quello del programma per quella serata`.
- [ ] **Step 3:** Esegui `npx vitest run tests/presenze.test.ts tests/valutazioni.test.ts`. Atteso: FAIL.
- [ ] **Step 4:** Implementa; i tentativi si contano nella tabella dei limiti di richieste di Wild-Working (solo impronte, cancellate dopo un'ora), non in chiaro.
- [ ] **Step 5:** Rilancia. Atteso: PASS. Commit.

### Task 9: Classifica

**Files:**
- Create: `lib/classifica.ts`, `lib/db/classifica.ts`
- Test: `tests/classifica.test.ts`

**Interfaces:**
- Produces: `ordinaClassifica(righe: { filmId: string; titolo: string; media: number; valutazioni: number }[]): RigaClassifica[]` con `RigaClassifica = { filmId: string; titolo: string; media: number; valutazioni: number; pochiVoti: boolean; posizione: number | null }`; `leggiClassifica(): Promise<RigaClassifica[]>`.

Regole: sotto `MIN_VOTI_CLASSIFICA` valutazioni → `pochiVoti: true` e `posizione: null`, in fondo; gli altri per media decrescente, poi più valutazioni, poi titolo; `media` arrotondata a 1 decimale.

- [ ] **Step 1: test:** `sotto 5 valutazioni è pochiVoti senza posizione`; `ordine per media, poi per numero di valutazioni, poi per titolo`; `media 8.25 diventa 8.3 e 7.04 diventa 7.0`; `classifica vuota se non ci sono valutazioni`.
- [ ] **Step 2:** Esegui `npx vitest run tests/classifica.test.ts`. Atteso: FAIL.
- [ ] **Step 3:** Implementa `ordinaClassifica` pura; `leggiClassifica` legge `classifica_pubblica` e i titoli da `film_pubblici`.
- [ ] **Step 4:** Rilancia. Atteso: PASS. Commit.

### Task 10: Pagine per le persone

**Files:**
- Create: `app/page.tsx` (calendario), `app/serata/[id]/page.tsx`, `app/proponi/page.tsx`, `app/classifica/page.tsx`, `app/impostazioni/page.tsx`, `app/accedi/page.tsx` (adattata), `components/{CartaSerata,ElencoCandidati,FormProposta,FormCodice,FormVoto}.tsx`
- Modify: `messages/{it,fr,en,es}.json` (testi di tutte le pagine)

**Interfaces:**
- Consumes: `leggiProgramma`, `votaSerata`, `proponiFilm`, `inserisciCodice`, `valutaFilm`, `leggiClassifica`, `sceglieLingua`, `messaggi`.

- [ ] **Step 1:** Costruisci le pagine mobile-first con le azioni lato server. Il calendario mostra per ogni serata: data, film in testa, "si chiude tra N giorni" o "chiuso", e se la serata è "da decidere". La pagina della serata elenca i candidati con i conteggi e il pulsante "Voto questo"; sotto, "Proponi un film" (se hai meno di 3 proposte) e, il giorno della serata, il campo del codice e il voto da 1 a 10. Un film già vinto in una serata precedente appare come "già in programma".
- [ ] **Step 2:** La pagina `classifica` mostra la classifica con "pochi voti" sotto la soglia. L'accesso richiesto solo per votare, proporre e valutare; calendario e classifica si vedono senza account.
- [ ] **Step 3:** Esegui `npm run typecheck && npm run lint && npx vitest run tests/i18n.test.ts`. Atteso: tutto passa (il test sulle chiavi cattura i testi mancanti).
- [ ] **Step 4:** Esegui `npm run dev` e prova a mano, a 390 px di larghezza, in tutte e 4 le lingue: accesso con link (Mailpit), voto, cambio voto, proposta, codice, valutazione. Annota cosa non torna prima di andare avanti.
- [ ] **Step 5:** Commit.

### Task 11: Amministrazione

**Files:**
- Create: `app/amministrazione/page.tsx`, `lib/db/amministrazione.ts`, `components/Admin*.tsx`
- Test: `tests/amministrazione.test.ts`

**Interfaces:**
- Produces: `apriSerataAlVoto(amministratoreId: string, serataId: string): Promise<void>`; `impostaSerata(amministratoreId: string, serataId: string, dati: { oraInizio: string | null; luogo: string | null }): Promise<void>`; `rimuoviUtente(amministratoreId: string, utenteId: string): Promise<void>` (cancella utente, voti, presenze e valutazioni).

- [ ] **Step 1: test:** `solo un amministratore può chiamare ciascuna funzione`; `apriSerataAlVoto rende votabile la serata`; `impostaSerata rifiuta un'ora diversa da HH:MM`; `rimuoviUtente toglie i suoi voti: il conteggio scende e il programma si ricalcola`.
- [ ] **Step 2:** Esegui `npx vitest run tests/amministrazione.test.ts`. Atteso: FAIL.
- [ ] **Step 3:** Implementa e costruisci la pagina: proposte in attesa con "approva / rifiuta", film approvati con "ritira", elenco delle serate con orario, luogo, "apri al voto" e codice di presenza da mostrare in sala (testo grande), numero di voti per serata, rimozione utente.
- [ ] **Step 4:** Rilancia i test. Atteso: PASS. Commit.

### Task 12: Diritti dell'utente

**Files:**
- Create: `lib/db/diritti.ts`, parte di `app/impostazioni/page.tsx`
- Test: `tests/diritti.test.ts`

**Interfaces:**
- Produces: `cancellaMioAccount(utenteId: string): Promise<void>` (cancella utente, voti, presenze, valutazioni, proposte non approvate; le proposte approvate restano con `proposto_da = null`); `impostaNomePubblico(utenteId: string, nome: string | null): Promise<{ ok: boolean }>` (riusa la validazione di `lib/db/utenti.ts` di Wild-Working).

- [ ] **Step 1: test:** `cancellaMioAccount non lascia righe con l'id dell'utente in nessuna tabella`; `le proposte approvate restano senza proponente`; `il nome del proponente compare in film_pubblici solo con mostra_nome e un nome pubblico impostato`.
- [ ] **Step 2:** Esegui `npx vitest run tests/diritti.test.ts`. Atteso: FAIL.
- [ ] **Step 3:** Implementa e collega ai pulsanti di `impostazioni` ("Cancella il mio account", nome pubblico, lingua).
- [ ] **Step 4:** Rilancia. Atteso: PASS. Commit.

### Task 13: Installazione sul telefono e pubblicazione

**Files:**
- Create: `app/manifest.ts`, `public/sw.js`, `public/icona-*.png`, `strumenti/genera-icone.mjs`, `PUBBLICAZIONE.md`
- Test: `tests/installabilita.test.ts`

- [ ] **Step 1:** Copia da Wild-Working `app/manifest.ts`, `public/sw.js` e `tests/installabilita.test.ts`; cambia nome, colori e logo (logo del cineforum: in attesa da te, nel frattempo quello di Comunità Sassifraga).
- [ ] **Step 2:** Esegui `npx vitest run tests/installabilita.test.ts && npm run test:rls`. Atteso: tutto passa; aggiorna lo script `test:rls` in `package.json` con i nuovi file di test.
- [ ] **Step 3:** In `PUBBLICAZIONE.md` elenca i passi che solo tu puoi fare: progetto Supabase di produzione e `supabase config push`; dominio e DNS (`cineforum.sassifraga.org`); dominio mittente verificato su Resend; `EMAIL_AMMINISTRATORI`, `CHIAVE_IMPRONTE_ACCESSO` e le chiavi Supabase come segreti di Cloudflare; informativa privacy che copra anche il Cineforum (oggi copre "l'associazione e i due servizi" di Wild-Working).
- [ ] **Step 4:** Esegui `npm run cloudflare:build && npm run cloudflare:preview` e ripeti a mano il giro del Task 10. Atteso: tutto funziona.
- [ ] **Step 5:** Commit.

---

## Verifica finale del piano

- **Copertura della spec:** calendario 12 serate e 8 votabili (Task 3, 4, 11); voto a testa, chiusura a 7 giorni, esclusione dello stesso film due volte (Task 5, 7); proposte con limite 3 e approvazione (Task 6); codice di presenza e valutazione 1–10, 7 giorni (Task 8); classifica con soglia 5 e voti singoli nascosti (Task 4, 9); 4 lingue (Task 2, 10); account aperto con rimozione da parte dell'amministratore (Task 11, 12); telefono e computer, installabile (Task 10, 13).
- **Nomi coerenti:** `votoAperto`, `chiusuraVoto`, `finestraCodice`, `fineModificaValutazione`, `calcolaProgramma`, `leggiProgramma`, `votaSerata`, `inserisciCodice`, `valutaFilm`, `ordinaClassifica` hanno la stessa firma dove definiti e dove usati.
- **Non verificato:** ho letto solo README, `package.json`, `config/limits.ts` e gli elenchi di cartelle di Wild-Working, non i file `lib/auth/*`, `lib/pulizie.ts` e le migration. Se il loro contenuto differisce da quanto assumo (per esempio `.Data` nei modelli email, o `lib/auth/ruoli.ts`), il passo interessato va adattato prima di eseguirlo.
