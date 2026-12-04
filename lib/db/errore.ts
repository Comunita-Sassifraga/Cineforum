/**
 * Trasforma l'errore di una richiesta a Supabase in un Error leggibile nei log.
 * Con il solo `message` un errore di rete o di permessi può risultare vuoto, e
 * nel pannello di Cloudflare resta una pila di chiamate senza una parola.
 */
export function erroreDb(e: { message?: string; code?: string; details?: string; hint?: string }): Error {
  const parti = [
    e.message || "errore del database senza messaggio",
    e.code ? `[codice ${e.code}]` : "",
    e.details ? `dettagli: ${e.details}` : "",
    e.hint ? `suggerimento: ${e.hint}` : "",
  ].filter(Boolean);
  return new Error(parti.join(" "));
}
