# Cineforum Ronco Canavese: piattaforma di proposte, voto e punteggi (bozza di design)

Data: 2026-12-03. Repo: Comunita-Sassifraga/Cineforum (oggi vuoto, solo README e LICENSE).
Stato: in attesa di approvazione. Non scrivere codice prima dell'approvazione.

## Intento e perché

La comunità di Ronco Canavese co-programma il cineforum gennaio-giugno 2027. Comunità Sassifraga APS lo organizza,
le persone propongono e votano i film direttamente dal sito, da telefono o computer, senza installare nulla.
Dopo ogni proiezione, chi era in sala dà un voto da 1 a 10 e si costruisce una classifica generale.

## Obiettivi

- Chiunque entra nel sito vede il calendario e può, fino a 7 giorni prima di ogni serata, votare un film
  tra quelli proposti oppure proporne uno nuovo.
- Il voto decide il film di 8 serate; le altre restano "da decidere" (si vedrà).
- Dopo ogni proiezione, chi era presente (verificato da un codice mostrato in sala) dà un voto da 1 a 10.
- Classifica generale pubblica costruita con quei voti.
- Si usa bene da telefono (prima scelta) e da computer.
- Interfaccia in italiano, francese, inglese e spagnolo.
- 10 proposte iniziali messe da Comunità Sassifraga: territorio montano, film dal mondo (provenienza dei rifugiati),
  2 o 3 per bambini.

## Non-obiettivi (per ora)

- Nessun effetto automatico della classifica sul calendario (cosa fa vincere le migliori proposte: da decidere dopo).
- Nessun pagamento, biglietteria o prenotazione dei posti.
- Nessuna gestione delle licenze di proiezione dentro la piattaforma (l'amministratore controlla fuori).
- Nessun commento o social tra utenti.
- Nessuna traduzione automatica dei contenuti scritti dalle persone.

## Anti-obiettivi (sarebbe un fallimento anche se "funziona")

- Voti gonfiati con account multipli o con voti dati senza essere stati alla serata.
- Chiedere troppi passaggi a chi vuole solo votare.
- Raccogliere più dati personali del necessario.

## Vincoli

- Date: ogni mercoledì dal 20 gennaio al 30 giugno 2027, 24 serate (decisione del 7 dicembre 2026: prima erano ogni
  2 mercoledì, 12 serate). Fuso Europe/Rome.
- La prima serata chiude il voto il 13 gennaio: il sito con le proposte deve essere pubblicato con anticipo.
- Base tecnica come Wild-Working: Next.js, React, Supabase (database, accesso con link email, regole di accesso ai dati),
  Tailwind, pubblicazione su Cloudflare, installabile su telefono, testi in file separato.
- Nessun codice Supabase nel browser, un cookie di sessione, tabelle chiuse di default con RLS e test sulle regole di accesso.

## Approcci considerati

1. Stessa base di Wild-Working (scelta): riuso accesso, schema base, grafica, installazione su telefono, test.
   Costo: serve Supabase e Cloudflare, come già per Wild-Working.
2. Sito senza account: più semplice ma voti facilmente gonfiabili. Scartato.
3. Modulo online esterno: va rifatto tutto (accesso, grafica, verifica presenza). Scartato.

Scelta di approccio: mia (l'utente ha delegato il "come"), non approvata come tale.

## Regole di comportamento

Decise dall'utente:
- Si vede la programmazione e si può cambiare il film votando una proposta di altri o la propria, fino a 7 giorni prima.
- Il voto sceglie 8 serate. Il resto del calendario: si vedrà.
- Dopo la proiezione, voto da 1 a 10 al film, poi classifica generale.
- Il codice mostrato in sala conferma la presenza.
- Date: ogni mercoledì dal 20 gennaio.

Scelte mie, da controllare:
- Le 8 serate votate sono le prime 8 (20 gen - 28 apr). Le altre 4 compaiono come "da decidere"; l'amministratore le apre al voto.
- Un voto a testa per serata, cambiabile fino alla chiusura. La chiusura è alle 00:00 del mercoledì di 7 giorni prima.
- Il film di una serata è il più votato. Con zero voti resta quello assegnato all'inizio; a parità vince quello assegnato prima.
- Un film si proietta una sola volta: le serate si chiudono in ordine di data, e un film già vinto esce dalle scelte delle serate successive.
- Chiunque abbia un account può proporre (massimo 3 proposte a testa). Ogni proposta ha titolo, anno, paese, motivazione, categoria
  (montagna, mondo, bambini) e link facoltativo. Entra tra i votabili solo dopo approvazione dell'amministratore (controllo licenze).
- Ogni film mostra un link «Scheda del film» per una descrizione più approfondita: la scheda su TMDB, la stessa base dati
  di locandine e trame, nella lingua di chi legge. Il link facoltativo messo a mano vince; senza id di TMDB si apre la ricerca per titolo.
- Codice di presenza: uno per serata, generato dall'amministratore e mostrato in sala. Vale dall'inizio della serata fino alle 23:59 dello stesso giorno.
  Chi lo inserisce risulta presente e può dare il voto 1-10, modificabile fino a 7 giorni dopo la serata.
- Classifica: media dei voti per film; sotto i 5 voti compare come "pochi voti". I voti singoli non si vedono.
- Pubblico: conteggi dei voti per film; nome del proponente mostrato solo se la persona lo sceglie.
- Account: chiunque con un indirizzo email; l'amministratore può togliere utenti e voti.
- Lingue dell'interfaccia: italiano, francese, inglese, spagnolo (decise dall'utente, "poi vediamo" per altre).
  Mie scelte: l'italiano è la lingua di partenza; la lingua si sceglie da un selettore, la prima volta dalla lingua del browser,
  e si ricorda; le traduzioni dei testi dell'interfaccia le scrive il costruttore e vanno riviste da persone madrelingua;
  i contenuti scritti dalle persone (titolo, motivazione di una proposta) non si traducono; un test controlla che ogni testo
  esista in tutte e 4 le lingue; le email di accesso sono nella lingua scelta.
- Amministratori: elenco di indirizzi email in configurazione (Comunità Sassifraga).
- Orario e luogo delle serate: campi modificabili dall'amministratore, da compilare.

## Di competenza di chi costruisce

Schema del database, schermate, testi nelle 4 lingue (un file per lingua), grafica coerente con Wild-Working, test, pubblicazione, dati delle 10 proposte iniziali
(titoli proposti: Il vento fa il suo giro, Le otto montagne, Heidi 2015, Kirikù e la strega Karabà, Il mio vicino Totoro,
Io capitano, Timbuktu, Persepolis, Wadjda, Cafarnao).
