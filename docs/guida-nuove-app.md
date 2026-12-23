# Guida allo sviluppo delle app di Comunità Sassifraga

Vale per ogni app nuova e per le modifiche importanti a quelle che ci sono. La
legge sia chi sviluppa sia Claude, **prima** di scrivere codice.

Come si usa: si copia la tabella «Stato» in fondo nel file `docs/stato-lista.md`
della nuova repo e la si tiene aggiornata. Ogni voce finisce in uno di questi
stati: **fatto** (con la prova: un file, un test, un comando), **non serve** (con il
perché), **manca** (con chi lo fa). «Dovrebbe funzionare» non è uno stato.

Modello di riferimento: la repo `Comunita-Sassifraga/Cineforum`. I file indicati
tra parentesi stanno lì e si possono copiare.

## 1. Prima del codice

1. Una pagina di progetto: a che serve, per chi, cosa **non** fa, regole decise da
   chi organizza e scelte fatte da chi sviluppa, tenute separate.
2. Dati personali: elenco di quelli raccolti, perché, per quanto tempo. Se un dato
   non serve, non si chiede.
3. Chi amministra, chi riceve gli allarmi, chi paga se si supera il piano gratuito.
4. Serve davvero un'app? Un modulo o un foglio condiviso non hanno manutenzione.

## 2. Base tecnica

Next.js, Supabase (regione UE), Tailwind, Cloudflare Workers, Resend. Si cambia
solo per un motivo scritto. Regole fisse:

- Il browser non parla mai con Supabase: chiavi solo sul server, nessuna variabile
  `NEXT_PUBLIC_` con segreti.
- Ogni tabella nasce chiusa (RLS attiva, nessun permesso) e ogni permesso si dà in una
  migrazione. Le regole che contano stanno nel database, non solo nelle pagine.
- L'identità viene dalla sessione, mai da un campo del modulo.
- Accesso con link per email: niente password da custodire o recuperare.
- Limiti in `config/`, colori e misure nei token, testi in un file per lingua.
- Le migrazioni vanno solo avanti: non si modifica una migrazione già applicata.

## 3. Dal primo giorno

| Voce | Fatto quando |
|---|---|
| CI | Ogni pull request esegue tipi, stile, test e `npm audit`, **e avvia il programma compilato** (`ci.yml`) |
| Pubblicazione | Si unisce a `main` e parte da sola; `main` accetta solo pull request con la CI verde |
| Test delle regole | Scritti prima del codice; ogni bug corretto lascia un test che lo riprodurrebbe |
| Test dei permessi | Provano che chi non è collegato e chi non è amministratore **non** può leggere né scrivere (`rls.test.ts`) |
| Elenco delle porte | Un test elenca ogni route e azione con il suo controllo; una porta nuova lo fa fallire (`porte.test.ts`) |
| Segreti | Mai nella repo; blocco dei segreti attivo su GitHub; `.env.local.example` senza valori |
| Registro errori | Ogni `catch` che va avanti scrive una riga, senza email, indirizzi di rete, codici o chiavi (`lib/registro.ts`) |
| README | Una persona nuova avvia l'app e i test seguendo solo quello |

## 4. Prima di aprire al pubblico

**Affidabilità**

- [ ] Prova di fumo sul sito pubblicato, dopo ogni pubblicazione e a orari fissi (`prova-fumo.mjs`)
- [ ] `/api/salute` controlla anche il database
- [ ] Un guasto avvisa una persona precisa, e si è provato che l'avviso le arriva
- [ ] Sorveglianza da fuori GitHub e fuori dal fornitore del sito
- [ ] Limite alle richieste su accesso, codici, invio di email e servizi esterni a consumo
- [ ] Se un servizio esterno non risponde, l'app funziona con qualcosa in meno
- [ ] Procedura per tornare alla versione precedente, provata una volta
- [ ] Copia dei dati fuori dal fornitore, **e un ripristino riuscito** con data annotata
- [ ] Piano, limiti di spesa e avvisi di fatturazione controllati per ogni servizio
- [ ] Ambiente di prova con dati finti, mai con una copia di quelli veri

**Persone**

- [ ] Pagine 404 ed errore nella lingua di chi legge; elenchi vuoti con una frase; attesa visibile su link e pulsanti
- [ ] Provata a 320, 390, 820 e 1440 pixel, su un telefono Android e un iPhone veri
- [ ] Provata con rete lenta e senza rete
- [ ] Accessibile: controllo automatico (axe) senza errori, uso con la sola tastiera, contrasto 4,5:1, testo ingrandito al 200%
- [ ] Immagini ridotte, con larghezza e altezza dichiarate; file con impronta nel nome conservati a lungo (`public/_headers`)

**Farsi trovare**

- [ ] Titolo, descrizione e indirizzo canonico propri per ogni pagina pubblica; `noindex` su quelle personali
- [ ] `robots.txt`, `sitemap.xml`, dati strutturati schema.org (eventi, luoghi, organizzazione), provati con un validatore
- [ ] Immagine di anteprima e icone, provate incollando il link su WhatsApp

**Regole e dati**

- [ ] Informativa privacy che nomina questa app, i suoi dati, i fornitori e i tempi
- [ ] Condizioni d'uso, se le persone pubblicano contenuti, votano o pagano
- [ ] Banner dei cookie solo se ci sono cookie non tecnici: la strada migliore è non averne
- [ ] Ognuno può scaricare i propri dati e cancellare l'account da solo
- [ ] Dominio con HTTPS; SPF, DKIM **e DMARC** sul dominio che spedisce
- [ ] Statistiche solo se qualcuno le leggerà, senza cookie, e scritte nell'informativa

## 5. Se l'app usa un modello di IA

- [ ] Raccolta di casi di prova con la risposta attesa, eseguita a ogni cambio di prompt o modello
- [ ] Il testo di utenti, email e pagine web è un dato, mai un'istruzione; provato con tentativi di aggirarlo
- [ ] Il modello non può fare da solo azioni che non si annullano
- [ ] Se il servizio non risponde: messaggio chiaro o strada senza IA
- [ ] Testi troppo lunghi rifiutati o divisi, non tagliati in silenzio
- [ ] Tetto di spesa mensile e limite per persona
- [ ] Le persone sanno che risponde un'IA; nessun dato personale inviato senza che l'informativa lo dica

## 6. Lezioni già pagate

- **Il programma compilato è un'altra cosa.** Con Next 16.5.0 i test passavano e il sito
  dava errore 500. Next, adattatore e Wrangler si aggiornano a mano, insieme, provando il Worker.
- **Gli orari di GitHub Actions non sono puntuali.** Nel dicembre 2026 un lavoro delle 9:23
  è partito tra il primo pomeriggio e la notte seguente. Per un'ora precisa: Cron Triggers di Cloudflare.
  Ogni lavoro pianificato deve poter essere ripetuto senza doppioni.
- **Una copia non provata non è una copia.** Quella del Film Club, caricata così com'è, si
  fermava sui dati messi dalle migrazioni: serve prima svuotare (`ripristina-dati.sh`).
- **`loading.tsx` cambia i codici di stato**: una pagina inesistente può rispondere 200. Dove
  servono 404 e rinvii veri si segnala l'attesa su link e pulsanti (`InAttesa.tsx`).
- **«Qualcosa non ha funzionato» senza una riga nel registro** è un errore che nessuno troverà.
- **La repo è pubblica**: niente copie dei dati, nemmeno cifrate, e niente nomi nelle segnalazioni.

## 7. Dopo l'apertura

- Ogni settimana: segnalazioni aperte e aggiornamenti di sicurezza.
- Ogni mese: copia dei dati, consumi rispetto ai limiti dei piani.
- Ogni sei mesi: prova di ripristino, elenco degli amministratori, informativa ancora vera.
- Una chiave finita in chat, in un log o nella repo si **sostituisce subito**: cancellarla dal testo non basta.
- Quando l'app non serve più: avviso alle persone, dati cancellati, servizi e chiavi spenti.

## Stato (da copiare in `docs/stato-lista.md`)

| Voce | Stato | Prova, motivo o chi lo fa |
|---|---|---|
| CI e pubblicazione | | |
| Test: regole, permessi, porte, fumo | | |
| Registro errori, allarmi, sorveglianza | | |
| Limiti alle richieste e di spesa | | |
| Copia, ripristino, ritorno indietro | | |
| Ambiente di prova | | |
| Segreti e dipendenze | | |
| Pagine d'errore, attesa, elenchi vuoti | | |
| Dispositivi, rete lenta, accessibilità | | |
| Motori di ricerca, anteprima, icone | | |
| Privacy, condizioni, cookie, diritti | | |
| Dominio e autenticazione email | | |
| Prestazioni: immagini, copie, misure | | |
| Intelligenza artificiale | | |
| README | | |
