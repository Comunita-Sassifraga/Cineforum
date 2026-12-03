/**
 * Controllo di una proposta di film. Lo rispecchia `proponi_film` in
 * supabase/migrations/20261210120000_proposte.sql: tests/proposte.test.ts li
 * prova sugli stessi bordi.
 */

export const CATEGORIE = ["montagna", "mondo", "bambini"] as const;
export type Categoria = (typeof CATEGORIE)[number];

export type PropostaIn = {
  titolo: string;
  anno: number;
  paese: string;
  motivazione: string;
  categoria: Categoria;
  link?: string;
  mostraNome: boolean;
};

export const ANNO_MIN = 1895;
export const ANNO_MAX = 2027;

export type EsitoValidazione =
  | { ok: true; valore: PropostaIn }
  | { ok: false; errori: Record<string, string> };

export function validaProposta(input: PropostaIn): EsitoValidazione {
  const errori: Record<string, string> = {};
  const titolo = input.titolo.trim();
  const paese = input.paese.trim();
  const motivazione = input.motivazione.trim();
  const link = input.link?.trim() || undefined;

  if (titolo.length < 1 || titolo.length > 120) errori.titolo = "titolo";
  if (!Number.isInteger(input.anno) || input.anno < ANNO_MIN || input.anno > ANNO_MAX) errori.anno = "anno";
  if (paese.length < 1 || paese.length > 80) errori.paese = "paese";
  if (motivazione.length < 1 || motivazione.length > 500) errori.motivazione = "motivazione";
  if (!CATEGORIE.includes(input.categoria)) errori.categoria = "categoria";
  if (link !== undefined && (!/^https?:\/\//i.test(link) || link.length > 300)) errori.link = "link";

  if (Object.keys(errori).length > 0) return { ok: false, errori };
  const valore: PropostaIn = { ...input, titolo, paese, motivazione };
  if (link !== undefined) valore.link = link;
  else delete valore.link;
  return { ok: true, valore };
}
