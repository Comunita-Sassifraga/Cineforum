import { riempi, type Messaggi } from "@/lib/i18n";

/** «Italia, 2022 · Dal mondo»: paese e tema compaiono solo se ci sono (i film da TMDB possono non averli). */
export function metaFilm(
  t: Messaggi,
  film: { paese: string | null; anno: number; categoria: keyof Messaggi["categorie"] | string | null },
): string {
  const base = film.paese ? riempi(t.serata.meta, { paese: film.paese, anno: film.anno }) : String(film.anno);
  const tema = film.categoria ? t.categorie[film.categoria as keyof Messaggi["categorie"]] : undefined;
  return tema ? `${base} · ${tema}` : base;
}
