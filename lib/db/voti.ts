/**
 * Voto sulle serate. Sottile: i controlli (voto aperto, serata votabile, film
 * approvato) stanno nelle funzioni SQL, che usano l'orologio del database e
 * l'identità della sessione. Il client passato è quello della persona.
 */

import { erroreDb } from "@/lib/db/errore";
import type { Client } from "@/lib/db/client";

export type EsitoVoto =
  | { ok: true }
  | { ok: false; motivo: "chiuso" | "serata_non_votabile" | "film_non_votabile" };

export async function votaSerata(client: Client, serataId: string, filmId: string): Promise<EsitoVoto> {
  const { data, error } = await client.rpc("vota_serata", { p_serata: serataId, p_film: filmId });
  if (error) throw erroreDb(error);
  if (data === "ok") return { ok: true };
  return { ok: false, motivo: data as "chiuso" | "serata_non_votabile" | "film_non_votabile" };
}

export async function ritiraVoto(client: Client, serataId: string): Promise<{ ok: boolean }> {
  const { data, error } = await client.rpc("ritira_voto", { p_serata: serataId });
  if (error) throw erroreDb(error);
  return { ok: data === "ok" };
}

/** L'identificatore del film che la persona ha votato in quella serata, o null. */
export async function mioVoto(client: Client, serataId: string): Promise<string | null> {
  const { data, error } = await client.rpc("mio_voto", { p_serata: serataId });
  if (error) throw erroreDb(error);
  return (data as string | null) ?? null;
}
