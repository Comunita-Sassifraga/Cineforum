/**
 * Registro degli errori: una riga JSON per errore, letta nel pannello di
 * Cloudflare (Workers → cineforum → Observability; si filtra per `dove`).
 *
 * Serve soprattutto dove il codice gestisce l'errore e va avanti: la persona
 * legge «qualcosa non ha funzionato», e senza questa riga nessuno saprebbe
 * perché. Mai indirizzi email, di rete, codici di accesso o chiavi (CLAUDE.md).
 */

const TOLTI: ReadonlyArray<[RegExp, string]> = [
  [/[^\s@=()<>"']+@[^\s@()<>"']+\.[a-z]{2,}/gi, "[email]"],
  [/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, "[rete]"],
  // IPv6: almeno quattro gruppi, oppure la forma abbreviata con «::». Un'ora (21:00:05) non lo è.
  [/\b(?:[0-9a-f]{1,4}:){3,7}[0-9a-f]{1,4}\b|\b(?:[0-9a-f]{1,4}:)+:(?:[0-9a-f]{1,4}:?)*/gi, "[rete]"],
  [/\b(api_key|token_hash|token|apikey|access_token|refresh_token)=[^&\s"']+/gi, "$1=[tolto]"],
  [/\bBearer\s+\S+/gi, "Bearer [tolto]"],
];

export function ripulisci(testo: string): string {
  return TOLTI.reduce((t, [cosa, con]) => t.replace(cosa, con), testo);
}

/** `dove` è un nome breve e fisso, per esempio "serata.vota". Non lancia mai. */
export function registraErrore(dove: string, errore: unknown): void {
  const e = errore instanceof Error ? errore : null;
  console.error(
    JSON.stringify({
      livello: "errore",
      dove,
      tipo: e?.name ?? typeof errore,
      messaggio: ripulisci(e ? e.message : typeof errore === "string" ? errore : "errore senza messaggio"),
    }),
  );
}
