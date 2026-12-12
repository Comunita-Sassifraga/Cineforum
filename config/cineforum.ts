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

/** Prima serata: un mercoledì. */
export const PRIMA_SERATA = "2027-01-20";
/** Distanza tra due serate: ogni mercoledì. */
export const PASSO_GIORNI = 7;
/** Ultimo giorno in cui può cadere una serata (incluso). */
export const ULTIMA_DATA = "2027-06-30";
/** Quante serate sono decise dal voto; le altre restano "poi vediamo". */
export const SERATE_VOTATE = 8;
/** Il voto su una serata si chiude a mezzanotte (Roma) di tanti giorni prima. */
export const GIORNI_CHIUSURA_VOTO = 7;
/** Proposte di film che una persona può fare. */
export const MAX_PROPOSTE_PER_PERSONA = 3;
/** Valutazioni minime perché un film entri nella classifica. */
export const MIN_VOTI_CLASSIFICA = 5;
/** Giorni, dopo la serata, in cui si può ancora cambiare la propria valutazione. */
export const GIORNI_MODIFICA_VALUTAZIONE = 7;
/** Estremi della valutazione di un film. */
export const VOTO_MIN = 1;
export const VOTO_MAX = 10;

/** Dove si tengono le serate, se non è scritto altro: nome del luogo e paese. */
export const SEDE_NOME = "Teatro comunale di Ronco Canavese";
export const SEDE_PAESE = "Ronco Canavese";
/** Posizione esatta della sede (latitudine,longitudine) per il pin su Google Maps. */
export const SEDE_COORDINATE = "45.498981973419504,7.546036827413942";

/**
 * Scheda approfondita di ogni film: TMDB (The Movie Database), la stessa base
 * dati da cui arrivano locandine, trame e registi. È comunitaria, senza
 * pubblicità nelle schede e tradotta: si apre nella lingua di chi legge.
 */
export const SITO_SCHEDE_FILM = "https://www.themoviedb.org";
export const LINGUA_SCHEDE_FILM: Record<Lingua, string> = {
  it: "it-IT",
  fr: "fr-FR",
  en: "en-US",
  es: "es-ES",
};
