/**
 * Esito del voto: quale film va in quale serata. Funzione pura, nessun accesso
 * al database: le serate, i film e i voti arrivano dal chiamante.
 */

export type StatoFilm = "in_attesa" | "approvato" | "rifiutato" | "ritirato";

/** `ospite`: serata a cura di un'altra associazione, con il film fisso e riservato. */
export type SerataIn = { id: string; data: string; votabile: boolean; filmAssegnatoId: string | null; ospite?: boolean };
export type FilmIn = { id: string; ordineIniziale: number; stato: StatoFilm };
export type VotoIn = { serataId: string; filmId: string };
export type VoceProgramma = { serataId: string; filmId: string | null; conteggi: Record<string, number> };

/**
 * Le serate si esaminano in ordine di data. In ognuna vince, tra i film
 * approvati non ancora vinti, quello con più voti; a parità quello con
 * `ordineIniziale` più basso. Senza voti resta il film assegnato, se è ancora
 * disponibile, altrimenti passa il primo disponibile. Una serata non votabile
 * senza assegnazione resta vuota; con un film assegnato (o se è una serata
 * ospite) ha quel film fisso, riservato a lei. I voti su una serata non votabile non contano.
 */
export function calcolaProgramma(serate: SerataIn[], film: FilmIn[], voti: VotoIn[]): VoceProgramma[] {
  const perOrdine = film
    .filter((f) => f.stato === "approvato")
    .sort((a, b) => a.ordineIniziale - b.ordineIniziale);
  const vinti = new Set<string>();
  // Una serata ospite, o non votabile con un film già deciso, ha il film fisso:
  // quel film è riservato alla serata e non concorre altrove.
  const fissa = (s: SerataIn) => (s.ospite || !s.votabile) && s.filmAssegnatoId !== null;
  const riservati = new Set(serate.filter(fissa).map((s) => s.filmAssegnatoId as string));

  return [...serate]
    .sort((a, b) => a.data.localeCompare(b.data))
    .map((s): VoceProgramma => {
      if (s.ospite || fissa(s)) return { serataId: s.id, filmId: s.filmAssegnatoId, conteggi: {} };
      const conteggi: Record<string, number> = {};
      if (s.votabile) {
        for (const v of voti) {
          if (v.serataId === s.id) conteggi[v.filmId] = (conteggi[v.filmId] ?? 0) + 1;
        }
      }
      const disponibili = perOrdine.filter((f) => !vinti.has(f.id) && !riservati.has(f.id));

      let vincitore: FilmIn | undefined;
      let massimo = 0;
      for (const f of disponibili) {
        const n = conteggi[f.id] ?? 0;
        if (n > massimo) {
          massimo = n;
          vincitore = f;
        }
      }
      if (!vincitore) {
        if (!s.votabile && s.filmAssegnatoId === null) {
          return { serataId: s.id, filmId: null, conteggi };
        }
        vincitore = disponibili.find((f) => f.id === s.filmAssegnatoId) ?? disponibili[0];
      }
      if (vincitore) vinti.add(vincitore.id);
      return { serataId: s.id, filmId: vincitore?.id ?? null, conteggi };
    });
}

/** Il film che il programma dà a una serata, o null se la serata è vuota o non esiste. */
export function filmDellaSerata(programma: VoceProgramma[], serataId: string): string | null {
  return programma.find((v) => v.serataId === serataId)?.filmId ?? null;
}

/** Il film ha già vinto una serata precedente a questa? Allora non può più concorrere. */
export function vintoPrima(programma: VoceProgramma[], serataId: string, filmId: string): boolean {
  const posizione = programma.findIndex((v) => v.serataId === serataId);
  if (posizione < 0) return false;
  return programma.slice(0, posizione).some((v) => v.filmId === filmId);
}
