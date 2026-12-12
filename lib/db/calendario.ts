/**
 * Ciò che serve per mostrare il calendario e la pagina di una serata: serate,
 * film approvati e programma. Si legge col client di servizio perché il
 * programma conta i voti singoli; alle pagine esce solo ciò che è pubblico
 * (conteggi, mai chi ha votato).
 */

import { erroreDb } from "@/lib/db/errore";
import { clientDiServizio } from "@/lib/db/servizio";
import { filmConLocandina } from "@/lib/db/locandine";
import { leggiProgramma } from "@/lib/db/programma";
import type { Categoria } from "@/lib/film-validazione";
import type { VoceProgramma } from "@/lib/voto/programma";

export type FilmPubblico = {
  id: string;
  titolo: string;
  anno: number;
  paese: string | null;
  motivazione: string | null;
  categoria: Categoria | null;
  regista: string | null;
  link: string | null;
  /** Id del film su TMDB, per la scheda approfondita; manca finché non si trova. */
  tmdbId: number | null;
  nomeProponente: string | null;
  /** C'è una locandina conservata: sta su /locandina/<id>. */
  haLocandina: boolean;
};

export type SerataPubblica = {
  id: string;
  data: string;
  oraInizio: string | null;
  luogo: string | null;
  votabile: boolean;
  /** Associazione che cura la serata, se non è quella del cineforum. */
  aCuraDi: string | null;
};

export type VistaCalendario = {
  serate: SerataPubblica[];
  film: FilmPubblico[];
  /** Un elemento per serata, in ordine di data. */
  programma: VoceProgramma[];
};

export async function leggiVistaCalendario(): Promise<VistaCalendario> {
  const db = clientDiServizio();
  const [serate, film, programma, conLocandina] = await Promise.all([
    db.from("serate_pubbliche").select("id, data, ora_inizio, luogo, votabile, a_cura_di").order("data"),
    db
      .from("film_pubblici")
      .select("id, titolo, anno, paese, motivazione, categoria, link, nome_proponente, regista, tmdb_id"),
    leggiProgramma(),
    filmConLocandina(),
  ]);
  if (serate.error) throw erroreDb(serate.error);
  if (film.error) throw erroreDb(film.error);

  return {
    serate: (serate.data as Array<{
      id: string; data: string; ora_inizio: string | null; luogo: string | null; votabile: boolean;
      a_cura_di: string | null;
    }>).map((s) => ({
      id: s.id,
      data: s.data,
      oraInizio: s.ora_inizio ? s.ora_inizio.slice(0, 5) : null,
      luogo: s.luogo,
      votabile: s.votabile,
      aCuraDi: s.a_cura_di,
    })),
    film: (film.data as Array<{
      id: string; titolo: string; anno: number; paese: string | null; motivazione: string | null;
      categoria: Categoria | null; link: string | null; nome_proponente: string | null;
      regista: string | null; tmdb_id: number | null;
    }>).map((f) => ({
      id: f.id,
      titolo: f.titolo,
      anno: f.anno,
      paese: f.paese,
      motivazione: f.motivazione,
      categoria: f.categoria,
      regista: f.regista,
      link: f.link,
      tmdbId: f.tmdb_id,
      nomeProponente: f.nome_proponente,
      haLocandina: conLocandina.has(f.id),
    })),
    programma,
  };
}
