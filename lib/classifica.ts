/** Classifica generale dei film dopo le proiezioni. Funzione pura. */

import { MIN_VOTI_CLASSIFICA } from "@/config/cineforum";

export type RigaIn = { filmId: string; titolo: string; media: number; valutazioni: number };
export type RigaClassifica = RigaIn & { pochiVoti: boolean; posizione: number | null };

function unDecimale(x: number): number {
  return Math.round((x + Number.EPSILON) * 10) / 10;
}

/**
 * Per media (quella mostrata, a un decimale) decrescente, poi più valutazioni,
 * poi titolo. Con meno di MIN_VOTI_CLASSIFICA valutazioni un film non ha
 * posizione e sta in fondo, ordinato con le stesse regole.
 */
export function ordinaClassifica(righe: RigaIn[]): RigaClassifica[] {
  const ordinate = righe
    .map((r) => ({ ...r, media: unDecimale(r.media) }))
    .sort(
      (a, b) =>
        b.media - a.media || b.valutazioni - a.valutazioni || a.titolo.localeCompare(b.titolo, "it"),
    );
  const classificate = ordinate.filter((r) => r.valutazioni >= MIN_VOTI_CLASSIFICA);
  const poche = ordinate.filter((r) => r.valutazioni < MIN_VOTI_CLASSIFICA);
  return [
    ...classificate.map((r, i): RigaClassifica => ({ ...r, pochiVoti: false, posizione: i + 1 })),
    ...poche.map((r): RigaClassifica => ({ ...r, pochiVoti: true, posizione: null })),
  ];
}
