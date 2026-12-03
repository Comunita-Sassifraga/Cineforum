/**
 * Parametri del cineforum: unica fonte di verità. Nulla in `app/`, `lib/` o
 * `tests/` ne scrive uno a mano. I limiti generici (sessione, link) stanno in
 * `config/limits.ts`.
 */

/** Lingue dell'interfaccia. La prima è la lingua di partenza. */
export const LINGUE = ["it", "fr", "en", "es"] as const;
export type Lingua = (typeof LINGUE)[number];

/** Lingua usata quando il browser non ne chiede una supportata. */
export const LINGUA_BASE: Lingua = "it";

/** Ogni lingua scritta nella propria lingua, per il selettore. */
export const NOMI_LINGUE: Record<Lingua, string> = {
  it: "Italiano",
  fr: "Français",
  en: "English",
  es: "Español",
};

/** Nome del cookie con la lingua scelta (funzionale, non è un dato personale). */
export const COOKIE_LINGUA = "lingua";
