/**
 * Intestazioni di sicurezza, aggiunte a ogni risposta da `next.config.ts`.
 * In un posto solo, così `tests/intestazioni-sicurezza.test.ts` controlla che
 * ci siano tutte e `next.config.ts` non ne scorda nessuna.
 *
 * Non c'è ancora una Content-Security-Policy completa (script-src e simili):
 * va provata sul sito vero perché le pagine hanno script in riga (i dati
 * strutturati e l'avvio di Next), e una CSP sbagliata rompe tutto in silenzio.
 * Qui c'è la parte che conta e non rischia nulla: `frame-ancestors 'none'`,
 * che — con X-Frame-Options — impedisce a un altro sito di incorniciare il
 * Film Club per ingannare chi vota (clickjacking).
 */

export const INTESTAZIONI_SICUREZZA: ReadonlyArray<{ key: string; value: string }> = [
  // Nessun altro sito può mettere il Film Club dentro una propria cornice.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  // Il browser non prova a indovinare il tipo di un file diverso da quello dichiarato.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Verso altri siti si manda solo l'origine, non l'indirizzo intero (che può avere parametri).
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Funzioni del dispositivo che l'app non usa: spente per tutti.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
];
