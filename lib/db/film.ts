/**
 * Proposte di film e moderazione. Sottili: i controlli veri stanno nelle
 * funzioni SQL `proponi_film` e `decidi_film`, che usano l'identità della
 * sessione (auth.uid()). Il client passato è quello della persona.
 */

import { erroreDb } from "@/lib/db/errore";
import type { Client } from "@/lib/db/client";
import { validaProposta, type PropostaIn } from "@/lib/film-validazione";

export type EsitoProposta =
  | { ok: true; filmId: string }
  | { ok: false; motivo: "limite" | "non_valido" | "non_autorizzato" | "gia_proposto" };

export async function proponiFilm(client: Client, input: PropostaIn): Promise<EsitoProposta> {
  const verifica = validaProposta(input);
  if (!verifica.ok) return { ok: false, motivo: "non_valido" };
  const v = verifica.valore;
  const { data, error } = await client.rpc("proponi_film", {
    p_titolo: v.titolo,
    p_anno: v.anno,
    p_paese: v.paese ?? null,
    p_trama: v.trama ?? null,
    p_tmdb_id: v.tmdbId ?? null,
    p_mostra_nome: v.mostraNome,
  });
  if (error) {
    if (/limite/.test(error.message)) return { ok: false, motivo: "limite" };
    if (/non_autorizzato/.test(error.message)) return { ok: false, motivo: "non_autorizzato" };
    if (/gia_proposto/.test(error.message)) return { ok: false, motivo: "gia_proposto" };
    return { ok: false, motivo: "non_valido" };
  }
  return { ok: true, filmId: data as string };
}

export type Decisione = "approva" | "rifiuta" | "ritira";

/** Solo amministratori: per chiunque altro la funzione SQL rifiuta e qui si lancia. */
export async function decidiFilm(client: Client, filmId: string, decisione: Decisione): Promise<void> {
  const { error } = await client.rpc("decidi_film", { p_film: filmId, p_decisione: decisione });
  if (error) throw erroreDb(error);
}
