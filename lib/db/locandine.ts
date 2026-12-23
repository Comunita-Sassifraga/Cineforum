/**
 * Locandine conservate sul nostro database (tabella chiusa `locandine`, solo
 * client di servizio). Si scaricano da TMDB una volta sola e si servono da
 * /locandina/<film>. Server only.
 */

import { erroreDb } from "@/lib/db/errore";
import { clientDiServizio } from "@/lib/db/servizio";
import { daBase64, inBase64 } from "@/lib/locandine/base64";
import { cercaIdTmdb, scaricaLocandinaDaTmdb, scaricaLocandinaPerId, type Locandina } from "@/lib/locandine/tmdb";
import { registraErrore } from "@/lib/registro";

/** Id dei film che hanno già una locandina. */
export async function filmConLocandina(): Promise<Set<string>> {
  const { data, error } = await clientDiServizio().from("locandine").select("film_id");
  if (error) throw erroreDb(error);
  return new Set((data as Array<{ film_id: string }>).map((r) => r.film_id));
}

/** La locandina di un film approvato, o null. Un film non approvato non ha locandina pubblica. */
export async function leggiLocandina(filmId: string): Promise<Locandina | null> {
  const db = clientDiServizio();
  const pubblico = await db.from("film_pubblici").select("id").eq("id", filmId).maybeSingle();
  if (pubblico.error) throw erroreDb(pubblico.error);
  if (!pubblico.data) return null;
  const { data, error } = await db.from("locandine").select("tipo, dati").eq("film_id", filmId).maybeSingle();
  if (error) throw erroreDb(error);
  if (!data) return null;
  const riga = data as { tipo: string; dati: string };
  return { tipo: riga.tipo, dati: daBase64(riga.dati) };
}

/**
 * Cerca su TMDB la locandina del film e la conserva (sostituisce la vecchia).
 * Al meglio possibile: senza chiave `TMDB_API_KEY`, senza risultato o con TMDB
 * in errore restituisce false e non solleva nulla.
 */
export async function scaricaLocandinaFilm(filmId: string): Promise<boolean> {
  try {
    const db = clientDiServizio();
    const film = await db.from("film").select("titolo, anno, tmdb_id").eq("id", filmId).maybeSingle();
    if (film.error || !film.data) return false;
    const { titolo, anno, tmdb_id: tmdbSalvato } = film.data as { titolo: string; anno: number; tmdb_id: number | null };
    const chiave = process.env.TMDB_API_KEY;
    // Senza id lo si cerca e lo si conserva: serve anche al link «Scheda del film».
    let tmdbId = tmdbSalvato;
    if (!tmdbId) {
      tmdbId = await cercaIdTmdb({ titolo, anno, chiave });
      if (tmdbId) await db.from("film").update({ tmdb_id: tmdbId }).eq("id", filmId).is("tmdb_id", null);
    }
    // Con l'id di TMDB si va dritti al film giusto; senza (i film iniziali) si cerca per titolo e anno.
    const locandina = tmdbId
      ? await scaricaLocandinaPerId({ id: tmdbId, chiave })
      : await scaricaLocandinaDaTmdb({ titolo, anno, chiave });
    if (!locandina) return false;
    const { error } = await db
      .from("locandine")
      .upsert({ film_id: filmId, tipo: locandina.tipo, dati: inBase64(locandina.dati), scaricata_il: new Date().toISOString() });
    return !error;
  } catch (errore) {
    registraErrore("locandine", errore);
    return false;
  }
}
