/**
 * Locandine da TMDB (https://www.themoviedb.org). La locandina si scarica una
 * volta sola e poi si serve dal nostro sito: i visitatori non parlano mai con
 * TMDB. Senza chiave, o a ogni errore, si restituisce null: il cineforum
 * funziona anche senza locandine.
 */

export type FetchLike = (url: string | URL, init?: RequestInit) => Promise<Response>;
export type Locandina = { tipo: string; dati: Uint8Array };

const API = "https://api.themoviedb.org/3/search/movie";
const IMMAGINI = "https://image.tmdb.org/t/p/w342";
const LIMITE_BYTE = 1_000_000;
const TIPI = ["image/jpeg", "image/png", "image/webp"];
/** Il token «API Read Access» (v4) è lungo e va nell'intestazione; la chiave v3 è di 32 caratteri. */
const SOGLIA_TOKEN = 100;

export async function scaricaLocandinaDaTmdb(
  { titolo, anno, chiave }: { titolo: string; anno: number; chiave: string | undefined },
  fetchFn: FetchLike = fetch,
): Promise<Locandina | null> {
  if (!chiave) return null;
  try {
    const url = new URL(API);
    url.searchParams.set("query", titolo);
    url.searchParams.set("year", String(anno));
    url.searchParams.set("language", "it-IT");
    const conToken = chiave.length > SOGLIA_TOKEN;
    if (!conToken) url.searchParams.set("api_key", chiave);

    const ricerca = await fetchFn(url, conToken ? { headers: { authorization: `Bearer ${chiave}` } } : undefined);
    if (!ricerca.ok) return null;
    const { results } = (await ricerca.json()) as { results?: Array<{ poster_path?: string | null }> };
    const percorso = results?.find((r) => typeof r.poster_path === "string" && r.poster_path.startsWith("/"))?.poster_path;
    if (!percorso) return null;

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
