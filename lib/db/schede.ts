/**
 * Completa l'id di TMDB dei film approvati che non lo hanno (i film iniziali,
 * o quelli scritti a mano), così il link «Scheda del film» porta dritto alla
 * scheda e non alla ricerca. Al meglio possibile: senza chiave o con TMDB in
 * errore non cambia nulla e non solleva. Server only.
 */

import { MAX_ID_TMDB_PER_NOTTE } from "@/config/limits";
import { clientDiServizio } from "@/lib/db/servizio";
import { cercaIdTmdb } from "@/lib/locandine/tmdb";
import { registraErrore } from "@/lib/registro";

/** Quanti film hanno ricevuto l'id. */
export async function completaIdTmdb(): Promise<number> {
  try {
    const chiave = process.env.TMDB_API_KEY;
    if (!chiave) return 0;
    const db = clientDiServizio();
    const { data, error } = await db
      .from("film")
      .select("id, titolo, anno")
      .eq("stato", "approvato")
      .is("tmdb_id", null)
      .limit(MAX_ID_TMDB_PER_NOTTE);
    if (error || !data) return 0;
    let completati = 0;
    for (const film of data as Array<{ id: string; titolo: string; anno: number }>) {
      const id = await cercaIdTmdb({ titolo: film.titolo, anno: film.anno, chiave });
      if (!id) continue;
      const scritto = await db.from("film").update({ tmdb_id: id }).eq("id", film.id).is("tmdb_id", null);
      if (!scritto.error) completati += 1;
    }
    return completati;
  } catch (errore) {
    registraErrore("schede", errore);
    return 0;
  }
}
