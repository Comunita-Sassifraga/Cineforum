/**
 * Il link «Scheda del film» di ogni film: una descrizione più approfondita su
 * TMDB, la base dati che usiamo già per locandine e trame. Un link messo a mano
 * dall'amministrazione vince; senza id di TMDB si apre la ricerca per titolo.
 */

import { LINGUA_SCHEDE_FILM, SITO_SCHEDE_FILM, type Lingua } from "@/config/cineforum";

export type FilmPerScheda = { link: string | null; tmdbId: number | null; titolo: string };

const linkSicuro = (link: string | null): string | null => {
  if (!link) return null;
  try {
    const url = new URL(link);
    return url.protocol === "https:" || url.protocol === "http:" ? link : null;
  } catch {
    return null;
  }
};

export function linkScheda(film: FilmPerScheda, lingua: Lingua): string {
  const aMano = linkSicuro(film.link);
  if (aMano) return aMano;
  const linguaTmdb = LINGUA_SCHEDE_FILM[lingua];
  if (film.tmdbId && Number.isInteger(film.tmdbId) && film.tmdbId > 0) {
    return `${SITO_SCHEDE_FILM}/movie/${film.tmdbId}?language=${linguaTmdb}`;
  }
  const ricerca = new URL("/search/movie", SITO_SCHEDE_FILM);
  ricerca.searchParams.set("query", film.titolo);
  ricerca.searchParams.set("language", linguaTmdb);
  return ricerca.toString();
}
