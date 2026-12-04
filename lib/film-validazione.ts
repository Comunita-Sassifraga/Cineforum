/**
 * Controllo di una proposta di film. Lo rispecchia `proponi_film` in
 * supabase/migrations/20261211120000_proposte_da_tmdb.sql: tests/proposte.test.ts
 * li prova sugli stessi bordi.
 *
 * Servono solo titolo e anno. Paese e trama (e l'id TMDB che li garantisce)
 * arrivano da TMDB quando c'è, altrimenti mancano.
 */

/** Categorie dei film iniziali. Le proposte nuove non ne hanno. */
export const CATEGORIE = ["montagna", "mondo", "bambini"] as const;
export type Categoria = (typeof CATEGORIE)[number];

export type PropostaIn = {
  titolo: string;
  anno: number;
  paese?: string;
  trama?: string;
  tmdbId?: number;
  mostraNome: boolean;
};

export const ANNO_MIN = 1895;
export const ANNO_MAX = 2027;
/** La descrizione di un film è di al più 50 parole (stesso limite nel database). */
export const TRAMA_MAX_PAROLE = 50;

export function contaParole(testo: string): number {
  const t = testo.trim();
  return t === "" ? 0 : t.split(/\s+/).length;
}

export type EsitoValidazione =
  | { ok: true; valore: PropostaIn }
  | { ok: false; errori: Record<string, string> };

export function validaProposta(input: PropostaIn): EsitoValidazione {
  const errori: Record<string, string> = {};
  const titolo = input.titolo.trim();
  const paese = input.paese?.trim() || undefined;
  const trama = input.trama?.trim() || undefined;

  if (titolo.length < 1 || titolo.length > 120) errori.titolo = "titolo";
  if (!Number.isInteger(input.anno) || input.anno < ANNO_MIN || input.anno > ANNO_MAX) errori.anno = "anno";
  if (paese !== undefined && paese.length > 80) errori.paese = "paese";
  if (trama !== undefined && contaParole(trama) > TRAMA_MAX_PAROLE) errori.trama = "trama";
  if (input.tmdbId !== undefined && (!Number.isInteger(input.tmdbId) || input.tmdbId < 1)) errori.tmdbId = "tmdbId";

  if (Object.keys(errori).length > 0) return { ok: false, errori };
  const valore: PropostaIn = { titolo, anno: input.anno, mostraNome: input.mostraNome };
  if (paese !== undefined) valore.paese = paese;
  if (trama !== undefined) valore.trama = trama;
  if (input.tmdbId !== undefined) valore.tmdbId = input.tmdbId;
  return { ok: true, valore };
}
