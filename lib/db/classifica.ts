/** Legge la classifica pubblica: medie e numero di valutazioni, mai quelle singole. */

import { clientDiServizio } from "@/lib/db/servizio";
import { ordinaClassifica, type RigaClassifica } from "@/lib/classifica";

export async function leggiClassifica(): Promise<RigaClassifica[]> {
  const db = clientDiServizio();
  const [medie, film] = await Promise.all([
    db.from("classifica_pubblica").select("film_id, media, valutazioni"),
    db.from("film_pubblici").select("id, titolo"),
  ]);
  if (medie.error) throw new Error(medie.error.message);
  if (film.error) throw new Error(film.error.message);

  const titoli = new Map((film.data as Array<{ id: string; titolo: string }>).map((f) => [f.id, f.titolo]));
  const righe = (medie.data as Array<{ film_id: string; media: string | number; valutazioni: string | number }>)
    .filter((m) => titoli.has(m.film_id))
    .map((m) => ({
      filmId: m.film_id,
      titolo: titoli.get(m.film_id) as string,
      media: Number(m.media),
      valutazioni: Number(m.valutazioni),
    }));
  return ordinaClassifica(righe);
}
