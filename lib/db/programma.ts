/** Legge serate, film e voti e ne ricava il programma. Server only, client di servizio. */

import { erroreDb } from "@/lib/db/errore";
import { clientDiServizio } from "@/lib/db/servizio";
import {
  calcolaProgramma,
  type FilmIn,
  type SerataIn,
  type VoceProgramma,
  type VotoIn,
} from "@/lib/voto/programma";

export async function leggiProgramma(): Promise<VoceProgramma[]> {
  const db = clientDiServizio();
  const [serate, film, voti] = await Promise.all([
    db.from("serate").select("id, data, votabile, film_assegnato_id, a_cura_di"),
    db.from("film").select("id, ordine_iniziale, stato"),
    db.from("voti_serata").select("serata_id, film_id"),
  ]);
  for (const r of [serate, film, voti]) if (r.error) throw erroreDb(r.error);

  return calcolaProgramma(
    (serate.data as Array<{ id: string; data: string; votabile: boolean; film_assegnato_id: string | null; a_cura_di: string | null }>).map(
      (s): SerataIn => ({
        id: s.id, data: s.data, votabile: s.votabile, filmAssegnatoId: s.film_assegnato_id, ospite: s.a_cura_di !== null,
      }),
    ),
    (film.data as Array<{ id: string; ordine_iniziale: number | null; stato: FilmIn["stato"] }>).map(
      (f): FilmIn => ({ id: f.id, ordineIniziale: f.ordine_iniziale ?? Number.MAX_SAFE_INTEGER, stato: f.stato }),
    ),
    (voti.data as Array<{ serata_id: string; film_id: string }>).map(
      (v): VotoIn => ({ serataId: v.serata_id, filmId: v.film_id }),
    ),
  );
}
