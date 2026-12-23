/**
 * Prova di fumo: il sito pubblicato risponde, e risponde la cosa giusta?
 *
 *   node strumenti/prova-fumo.mjs https://cineforum.sassifraga.org
 *   node strumenti/prova-fumo.mjs http://127.0.0.1:8787 --senza-database
 *
 * Solo letture, nessun segreto, nessuna dipendenza. Con --senza-database si
 * saltano le pagine che leggono il database: così la CI prova il Worker
 * compilato, ed è lì che si vedono i guasti che `next dev` nasconde
 * (come «e is not defined» con Next 16.5.0).
 */

import { pathToFileURL } from "node:url";

/** Oltre questo tempo una pagina conta come guasta. */
const MAX_MS = 8000;

/** @typedef {{ percorso: string, stato: number, contiene?: string, database?: boolean, maxMs?: number }} Controllo */

/** @type {Controllo[]} */
export const CONTROLLI = [
  { percorso: "/api/salute", stato: 200, contiene: '"ok":true', database: true },
  { percorso: "/", stato: 200, contiene: "/serata/", database: true },
  { percorso: "/classifica", stato: 200, contiene: "Film Club", database: true },
  { percorso: "/sitemap.xml", stato: 200, contiene: "/serata/", database: true },
  { percorso: "/accedi", stato: 200, contiene: 'type="email"' },
  { percorso: "/robots.txt", stato: 200, contiene: "sitemap.xml" },
  { percorso: "/manifest.webmanifest", stato: 200, contiene: "icona-512.png" },
  { percorso: "/sw.js", stato: 200, contiene: "daConservare" },
  { percorso: "/og-immagine.png", stato: 200 },
  { percorso: "/pagina-che-non-esiste", stato: 404, contiene: "Film Club" },
  // Le porte chiuse devono restare chiuse.
  { percorso: "/api/mestieri/pulizie", stato: 401 },
  { percorso: "/api/mestieri/avvisi", stato: 401 },
];

/**
 * @param {string} base
 * @param {Controllo} controllo
 * @returns {Promise<{ ok: boolean, percorso: string, ms: number, dettaglio: string }>}
 */
export async function controlla(base, { percorso, stato, contiene, maxMs = MAX_MS }) {
  const inizio = performance.now();
  const esito = (/** @type {boolean} */ ok, /** @type {string} */ dettaglio) => ({
    ok, percorso, ms: Math.round(performance.now() - inizio), dettaglio,
  });
  try {
    const risposta = await fetch(new URL(percorso, base), {
      redirect: "manual",
      headers: { "accept-language": "it" },
      signal: AbortSignal.timeout(Math.max(maxMs, 0) + 5000),
    });
    const corpo = await risposta.text();
    if (risposta.status !== stato) return esito(false, `stato ${risposta.status}, atteso ${stato}`);
    if (contiene && !corpo.includes(contiene)) return esito(false, `manca «${contiene}»`);
    if (performance.now() - inizio > maxMs) return esito(false, `più lento di ${maxMs} ms`);
    return esito(true, `stato ${stato}`);
  } catch (errore) {
    return esito(false, errore instanceof Error ? errore.message : "nessuna risposta");
  }
}

async function principale() {
  const [base, ...opzioni] = process.argv.slice(2);
  if (!base) {
    console.error("Uso: node strumenti/prova-fumo.mjs <indirizzo> [--senza-database]");
    process.exit(2);
  }
  const senzaDatabase = opzioni.includes("--senza-database");
  let guasti = 0;
  for (const controllo of CONTROLLI.filter((c) => !(senzaDatabase && c.database))) {
    let r = await controlla(base, controllo);
    // Un secondo tentativo: un singolo intoppo di rete non è un guasto.
    if (!r.ok) {
      await new Promise((ok) => setTimeout(ok, 3000));
      r = await controlla(base, controllo);
    }
    if (!r.ok) guasti += 1;
    console.log(`${r.ok ? "ok    " : "GUASTO"} ${r.percorso}  ${r.ms} ms  ${r.dettaglio}`);
  }
  console.log(guasti === 0 ? "Tutto bene." : `${guasti} controlli falliti.`);
  process.exit(guasti === 0 ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await principale();
