/**
 * TMDB (https://www.themoviedb.org): ricerca dei film, schede e locandine.
 * Le locandine si scaricano una volta sola e poi si servono dal nostro sito:
 * i visitatori non parlano mai con TMDB. Senza chiave, o a ogni errore, le
 * funzioni restituiscono null o [] e non sollevano nulla: il sito funziona
 * anche senza TMDB (si scrive a mano e non ci sono locandine).
 */

import { contaParole, TRAMA_MAX_PAROLE } from "@/lib/film-validazione";

export type FetchLike = (url: string | URL, init?: RequestInit) => Promise<Response>;
export type Locandina = { tipo: string; dati: Uint8Array };
export type RisultatoTmdb = { id: number; titolo: string; titoloOriginale: string; anno: number | null };
export type SchedaTmdb = {
  id: number;
  titolo: string;
  anno: number;
  paese: string | undefined;
  trama: string | undefined;
  percorsoLocandina: string | undefined;
  regista: string | undefined;
};

const API = "https://api.themoviedb.org/3";
const IMMAGINI = "https://image.tmdb.org/t/p/w500";
const LIMITE_BYTE = 1_000_000;
const TIPI = ["image/jpeg", "image/png", "image/webp"];
const MAX_RISULTATI = 6;
/** Il token «API Read Access» (v4) è lungo e va nell'intestazione; la chiave v3 è di 32 caratteri. */
const SOGLIA_TOKEN = 100;

async function chiama(
  percorso: string,
  parametri: Record<string, string>,
  chiave: string | undefined,
  fetchFn: FetchLike,
): Promise<unknown | null> {
  if (!chiave) return null;
  try {
    const url = new URL(`${API}${percorso}`);
    for (const [nome, valore] of Object.entries(parametri)) url.searchParams.set(nome, valore);
    const conToken = chiave.length > SOGLIA_TOKEN;
    if (!conToken) url.searchParams.set("api_key", chiave);
    const risposta = await fetchFn(url, conToken ? { headers: { authorization: `Bearer ${chiave}` } } : undefined);
    if (!risposta.ok) return null;
    return await risposta.json();
  } catch {
    return null;
  }
}

async function scaricaImmagine(percorso: string, fetchFn: FetchLike): Promise<Locandina | null> {
  try {
    if (!percorso.startsWith("/")) return null;
    const immagine = await fetchFn(`${IMMAGINI}${percorso}`);
    if (!immagine.ok) return null;
    const tipo = (immagine.headers.get("content-type") ?? "").split(";")[0].trim();
    if (!TIPI.includes(tipo)) return null;
    const dati = new Uint8Array(await immagine.arrayBuffer());
    if (dati.length === 0 || dati.length > LIMITE_BYTE) return null;
    return { tipo, dati };
  } catch {
    return null;
  }
}

const annoDa = (data: unknown): number | null => {
  const anno = typeof data === "string" ? Number(data.slice(0, 4)) : NaN;
  return Number.isInteger(anno) && anno > 0 ? anno : null;
};

/** Cerca per titolo (e, se si conosce, per anno). Al più 6 risultati, vuoto in caso di problemi. */
export async function cercaFilmTmdb(
  { query, anno, chiave }: { query: string; anno?: number; chiave: string | undefined },
  fetchFn: FetchLike = fetch,
): Promise<RisultatoTmdb[]> {
  const testo = query.trim();
  if (!testo) return [];
  const parametri: Record<string, string> = { query: testo, language: "it-IT", include_adult: "false" };
  if (anno !== undefined) parametri.year = String(anno);
  const corpo = (await chiama("/search/movie", parametri, chiave, fetchFn)) as {
    results?: Array<{ id?: number; title?: string; original_title?: string; release_date?: string }>;
  } | null;
  return (corpo?.results ?? [])
    .filter((r) => Number.isInteger(r.id) && typeof r.title === "string" && r.title !== "")
    .slice(0, MAX_RISULTATI)
    .map((r) => ({
      id: r.id as number,
      titolo: r.title as string,
      titoloOriginale: r.original_title ?? (r.title as string),
      anno: annoDa(r.release_date),
    }));
}

/** Accorcia la trama a TRAMA_MAX_PAROLE parole, preferibilmente su una frase, altrimenti su una parola. */
function accorcia(testo: string): string {
  if (contaParole(testo) <= TRAMA_MAX_PAROLE) return testo;
  const parole = testo.trim().split(/\s+/).slice(0, TRAMA_MAX_PAROLE);
  const taglio = parole.join(" ");
  const frase = Math.max(taglio.lastIndexOf(". "), taglio.lastIndexOf("! "), taglio.lastIndexOf("? "));
  const finale = /[.!?]$/.test(taglio) ? taglio.length - 1 : frase;
  if (finale > taglio.length / 2) return taglio.slice(0, finale + 1);
  return `${taglio.replace(/[\s.,;:]+$/, "")}…`;
}

function paesi(codici: Array<{ iso_3166_1?: string }> | undefined): string | undefined {
  const nomi = new Intl.DisplayNames(["it"], { type: "region" });
  const lista = (codici ?? [])
    .map((c) => c.iso_3166_1)
    .filter((c): c is string => typeof c === "string" && /^[A-Z]{2}$/.test(c))
    .map((c) => {
      try {
        return nomi.of(c) ?? c;
      } catch {
        return c;
      }
    });
  return lista.length > 0 ? lista.join(" / ") : undefined;
}

/** I registi (senza doppioni), «A e B» o «A, B e C». */
function registi(troupe: Array<{ job?: string; name?: string }> | undefined): string | undefined {
  const nomi = [...new Set((troupe ?? []).filter((m) => m.job === "Director" && m.name).map((m) => m.name as string))];
  if (nomi.length === 0) return undefined;
  const testo = nomi.length === 1 ? nomi[0] : `${nomi.slice(0, -1).join(", ")} e ${nomi[nomi.length - 1]}`;
  return testo.length <= 120 ? testo : undefined;
}

/** La scheda di un film: titolo, anno, paesi, trama e locandina. Null senza anno (non basterebbe a proporlo). */
export async function dettagliFilmTmdb(
  { id, chiave }: { id: number; chiave: string | undefined },
  fetchFn: FetchLike = fetch,
): Promise<SchedaTmdb | null> {
  if (!Number.isInteger(id) || id < 1) return null;
  const f = (await chiama(`/movie/${id}`, { language: "it-IT", append_to_response: "credits" }, chiave, fetchFn)) as {
    id?: number;
    title?: string;
    release_date?: string;
    overview?: string;
    poster_path?: string | null;
    production_countries?: Array<{ iso_3166_1?: string }>;
    credits?: { crew?: Array<{ job?: string; name?: string }> };
  } | null;
  const anno = annoDa(f?.release_date);
  if (!f || typeof f.title !== "string" || f.title === "" || anno === null) return null;
  const trama = f.overview?.trim();
  return {
    id,
    titolo: f.title,
    anno,
    paese: paesi(f.production_countries),
    trama: trama ? accorcia(trama) : undefined,
    regista: registi(f.credits?.crew),
    percorsoLocandina: typeof f.poster_path === "string" && f.poster_path.startsWith("/") ? f.poster_path : undefined,
  };
}

/** La locandina di un film di cui si conosce l'id di TMDB. */
export async function scaricaLocandinaPerId(
  { id, chiave }: { id: number; chiave: string | undefined },
  fetchFn: FetchLike = fetch,
): Promise<Locandina | null> {
  const scheda = await dettagliFilmTmdb({ id, chiave }, fetchFn);
  return scheda?.percorsoLocandina ? scaricaImmagine(scheda.percorsoLocandina, fetchFn) : null;
}

/** La locandina cercando per titolo e anno (film senza id di TMDB, come i dieci iniziali). */
export async function scaricaLocandinaDaTmdb(
  { titolo, anno, chiave }: { titolo: string; anno: number; chiave: string | undefined },
  fetchFn: FetchLike = fetch,
): Promise<Locandina | null> {
  if (!chiave) return null;
  const corpo = (await chiama("/search/movie", { query: titolo, year: String(anno), language: "it-IT" }, chiave, fetchFn)) as {
    results?: Array<{ poster_path?: string | null }>;
  } | null;
  const percorso = corpo?.results?.find((r) => typeof r.poster_path === "string" && r.poster_path.startsWith("/"))?.poster_path;
  return percorso ? scaricaImmagine(percorso, fetchFn) : null;
}

/** L'id di TMDB del primo film trovato per titolo e anno (i film iniziali non lo hanno). Null se non c'è. */
export async function cercaIdTmdb(
  { titolo, anno, chiave }: { titolo: string; anno: number; chiave: string | undefined },
  fetchFn: FetchLike = fetch,
): Promise<number | null> {
  const [primo] = await cercaFilmTmdb({ query: titolo, anno, chiave }, fetchFn);
  return primo ? primo.id : null;
}
