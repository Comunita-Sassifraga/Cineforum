/**
 * La copia locale. Il browser tiene da parte questo file e lo esegue tra la
 * pagina e la rete. Serve a una sola situazione: qualcuno in valle, senza
 * segnale, che vuole rileggere il calendario che aveva già aperto. Votare,
 * proporre e dare un voto chiedono la connessione, e lo dicono.
 *
 * Si conserva questo, e nient'altro:
 *
 *  - il calendario (`/`);
 *  - la pagina di cortesia che risponde a ogni altro indirizzo senza rete;
 *  - i file con cui queste due pagine sono disegnate: fogli di stile, font,
 *    logo, icone.
 *
 * Non si conserva mai, di proposito:
 *
 *  - le pagine di una serata, le proposte, la classifica: contengono voti e
 *    nomi pubblici che possono cambiare o essere tolti, e una copia sul
 *    telefono di un altro non si può ritirare;
 *  - niente di personale: impostazioni, accesso, il link dell'email,
 *    l'amministrazione, i lavori notturni. Un telefono non è un luogo che
 *    questa app controlla (CLAUDE.md: mai dati personali fuori dal server).
 *
 * Le pagine si chiedono prima alla rete e solo se manca si usa la copia: con
 * la connessione, ciò che si vede è ciò che dice il server.
 *
 * JavaScript semplice, servito come file statico: un service worker lo carica
 * il browser, non l'app, quindi non può importare dal resto del codice.
 * `tests/installabilita.test.ts` lo esegue e gli chiede, indirizzo per
 * indirizzo, che cosa conserverebbe.
 */

// Cambialo a ogni modifica di questo file: le copie vecchie si buttano all'attivazione.
const VERSIONE = "1";
const COPIA_PAGINE = `pagine-${VERSIONE}`;
const COPIA_RISORSE = `risorse-${VERSIONE}`;

/** Il calendario: l'unica cosa che apre `start_url`. */
const CALENDARIO = "/";

/** Mostrata al posto di ogni pagina che chiede la connessione. */
const SENZA_COLLEGAMENTO = "/senza-collegamento";

/** Le sole due pagine che si possono conservare. Ogni altra si chiede alla rete. */
const PAGINE = [CALENDARIO, SENZA_COLLEGAMENTO];

/**
 * File senza dati personali e con un nome che cambia quando cambia il
 * contenuto, così una copia vecchia non può essere quella sbagliata.
 * `/_next/image` porta il logo dell'intestazione: l'indirizzo contiene il nome
 * con l'impronta del file. `/logo-sassifraga.png` ha invece un nome fisso: se
 * si sostituisce il file, si alza VERSIONE perché nessuno tenga la copia vecchia.
 */
const RISORSE = ["/_next/static/", "/_next/image", "/icona-", "/logo.png", "/logo-sassifraga.png"];

/**
 * Se, e come, questo indirizzo può essere conservato.
 *
 * `navigazione` è vero per una richiesta con cui il browser mostra una pagina,
 * mai per le chiamate che l'app fa da sola: quelle non si toccano e falliscono
 * da sé quando manca la rete.
 */
function daConservare(indirizzo, navigazione) {
  let url;
  try {
    url = new URL(indirizzo, self.location.origin);
  } catch {
    return null;
  }
  if (url.origin !== self.location.origin) return null;
  if (navigazione) return PAGINE.includes(url.pathname) ? "pagina" : null;
  return RISORSE.some((inizio) => url.pathname.startsWith(inizio)) ? "risorsa" : null;
}

/** Si cerca per indirizzo, ignorando le intestazioni da cui Next fa variare le pagine. */
const CONFRONTO = { ignoreVary: true };

/** Sempre l'indirizzo intero: `/` messo da parte e `/` cercato sono la stessa chiave. */
function chiave(indirizzo) {
  return new URL(indirizzo, self.location.origin).toString();
}

async function conserva(nomeCopia, indirizzo, risposta) {
  const copia = await caches.open(nomeCopia);
  await copia.put(chiave(indirizzo), risposta);
}

async function daCopia(nomeCopia, indirizzo) {
  const copia = await caches.open(nomeCopia);
  return copia.match(chiave(indirizzo), CONFRONTO);
}

/** Prima la rete, poi la copia: con la connessione si vede sempre ciò che dice il server. */
async function rispondiPagina(richiesta) {
  const tipo = daConservare(richiesta.url, true);
  try {
    const risposta = await fetch(richiesta);
    if (tipo === "pagina" && risposta.ok) {
      await conserva(COPIA_PAGINE, richiesta.url, risposta.clone());
    }
    return risposta;
  } catch {
    if (tipo === "pagina") {
      const conservata = await daCopia(COPIA_PAGINE, richiesta.url);
      if (conservata) return conservata;
    }
    const cortesia = await daCopia(COPIA_PAGINE, SENZA_COLLEGAMENTO);
    return cortesia ?? Response.error();
  }
}

/** Prima la copia: questi file hanno il nome del loro contenuto e non cambiano. */
async function rispondiRisorsa(richiesta) {
  const conservata = await daCopia(COPIA_RISORSE, richiesta.url);
  if (conservata) return conservata;
  const risposta = await fetch(richiesta);
  if (risposta.ok) await conserva(COPIA_RISORSE, richiesta.url, risposta.clone());
  return risposta;
}

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    (async () => {
      // Una alla volta e senza pretese: una pagina che ora non si scarica (la
      // prima visita su una linea cattiva) non deve lasciare il browser senza
      // service worker.
      for (const pagina of PAGINE) {
        try {
          const risposta = await fetch(pagina, { cache: "no-store" });
          if (risposta.ok) await conserva(COPIA_PAGINE, pagina, risposta);
        } catch {
          // Niente da fare: la prossima visita con la connessione la conserva.
        }
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    (async () => {
      for (const nome of await caches.keys()) {
        if (nome !== COPIA_PAGINE && nome !== COPIA_RISORSE) await caches.delete(nome);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (evento) => {
  const richiesta = evento.request;
  // Solo lettura. Tutto ciò che scrive — voto, proposta, codice, voto al film —
  // va alla rete senza essere toccato e fallisce quando la rete non c'è.
  if (richiesta.method !== "GET") return;
  if (richiesta.mode === "navigate") {
    evento.respondWith(rispondiPagina(richiesta));
    return;
  }
  if (daConservare(richiesta.url, false) === "risorsa") {
    evento.respondWith(rispondiRisorsa(richiesta));
  }
});
