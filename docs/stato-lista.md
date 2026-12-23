# Film Club: stato della lista di pubblicazione

Controllo del 23 dicembre 2026. La lista generale è in `docs/guida-nuove-app.md`.

## A posto

| Voce | Prova |
|---|---|
| CI/CD | `.github/workflows/ci.yml`; pubblica Cloudflare (Workers Builds) da `main` |
| Test unitari e di regressione | `npm test`: regole, permessi del database, email, copia locale |
| Prova di fumo | `strumenti/prova-fumo.mjs`: in CI sul Worker compilato, poi sul sito vero |
| Motori di ricerca e assistenti | `app/robots.ts`, `app/sitemap.ts`, `lib/dati-strutturati.ts`, titolo e canonico per pagina |
| Allarmi | `allarmi.yml`: una segnalazione per ogni lavoro che fallisce, si chiude da sola |
| Uptime | `sorveglianza.yml` e `/api/salute` (orari GitHub non puntuali: vedi sotto) |
| Registro ed errori | `lib/registro.ts`, in Cloudflare Observability. Gli errori solo del browser non si raccolgono |
| Controllo su ogni porta | `tests/porte.test.ts`, `tests/rls.test.ts` |
| Dipendenze | Dependabot, CodeQL, `npm audit` in CI |
| Dispositivi e accessibilità | Provato in Chromium a 320, 390, 820, 1440 px con axe (WCAG 2.1 AA): nessuna violazione WCAG. Restano da provare telefoni veri |
| Rete lenta | Attesa visibile su link e pulsanti (`components/InAttesa.tsx`); calendario leggibile senza rete |
| Ritorno alla versione precedente | PUBBLICAZIONE.md, «Quando qualcosa si rompe» |
| Segreti | Nessuna chiave trovata nella storia della repo; blocco dei segreti attivo su GitHub |
| Limiti alle richieste | Link di accesso (5 per email, 20 per rete all'ora), codice di sala (5 all'ora), 3 proposte a testa. La ricerca su TMDB, solo per chi è collegato, non ha limite |
| Dominio e HTTPS | `cineforum.sassifraga.org`, certificato di Cloudflare |
| 404, 500, vuoti, attesa | `app/not-found.tsx`, `app/error.tsx`, `app/global-error.tsx` |
| Informativa privacy | sassifraga.org/trasparenza/privacy nomina Film Club, dati, fornitori e tempi |
| Cancellazione e copia dei dati | Impostazioni; account inattivi cancellati dopo 24 mesi |
| Verifica dell'email | È l'accesso stesso: si entra solo dal link ricevuto |
| Anteprima e icone | `lib/anteprima.ts`, `app/manifest.ts` |
| Immagini e copie | Locandine w500 con misure dichiarate, un giorno di copia; `public/_headers` per i file con impronta |
| README | Avvio, test e prova completa |
| Intestazioni di sicurezza | `config/intestazioni.ts`, `next.config.ts`: X-Frame-Options, CSP frame-ancestors, nosniff, Referrer-Policy, Permissions-Policy; niente X-Powered-By |

## Non serve

- **Banner dei cookie**: solo due cookie tecnici (sessione e lingua). Se si aggiungono statistiche, da rivedere.
- **Recupero password**: non ci sono password.
- **Prove del modello, prompt injection, modello di riserva, limiti di token**: l'app non usa IA.

## Manca: serve una persona o una decisione

| Voce | Cosa fare |
|---|---|
| Copia dei dati | Nessuna prova che la prima copia sia stata fatta: PUBBLICAZIONE.md §5b |
| Prova di ripristino | `strumenti/ripristina-dati.sh` è provato con dati finti; va provato con una copia vera |
| DMARC | Controllare nel DNS che il record ci sia; SPF e DKIM li verifica Resend |
| Limiti di spesa | Controllare piano e avvisi di Cloudflare, Supabase e Resend |
| Sorveglianza esterna | Un servizio gratuito che chiami `/api/salute` ogni 5 minuti |
| Ambiente di prova | Un secondo progetto Supabase e i segreti di anteprima. Oggi: anteprime senza dati e Supabase in locale |
| Prestazioni e statistiche | Tempi e errori del server ci sono in Cloudflare. Per i visitatori serve decidere se misurare, e aggiornare l'informativa |
| CSP completa (script-src) | Da provare sul sito vero: le pagine hanno script in riga |
| Condizioni d'uso | Una pagina breve su proposte, voti e rimozioni, approvata dall'associazione |
| Protezione di `main` | GitHub → Settings → Branches: solo pull request, con i due controlli della CI obbligatori |
| Orario dell'avviso | Previsto alle 9:00, ma GitHub lo fa partire ore dopo, anche di notte. Primo avviso vero: 13 gennaio 2027. Da spostare su un Cron Trigger di Cloudflare |
