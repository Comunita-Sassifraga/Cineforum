/**
 * Valutazioni dei film dopo la proiezione. Il film è quello che il programma
 * dà alla serata nel momento del voto; lo ricava questo file e lo passa alla
 * funzione SQL (che si può chiamare solo col client di servizio).
 */

import { erroreDb } from "@/lib/db/errore";
import { clientDiServizio } from "@/lib/db/servizio";
import { leggiProgramma } from "@/lib/db/programma";
import { filmDellaSerata } from "@/lib/voto/programma";

export type EsitoValutazione =
  | { ok: true }
  | { ok: false; motivo: "non_presente" | "voto_non_valido" | "chiusa" | "senza_film" };

export async function valutaFilm(
  utenteId: string,
  serataId: string,
  voto: number,
  adesso: Date,
): Promise<EsitoValutazione> {
  // NaN e Infinity non arrivano al database: JSON li trasformerebbe in null.
  if (!Number.isFinite(voto)) return { ok: false, motivo: "voto_non_valido" };

  const filmId = filmDellaSerata(await leggiProgramma(), serataId);
  const { data, error } = await clientDiServizio().rpc("valuta_film", {
    p_utente: utenteId,
    p_serata: serataId,
    p_film: filmId,
    p_voto: voto,
    p_adesso: adesso.toISOString(),
  });
  if (error) throw erroreDb(error);
  if (data === "ok") return { ok: true };
  return { ok: false, motivo: data as "non_presente" | "voto_non_valido" | "chiusa" | "senza_film" };
}
