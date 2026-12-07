/**
 * Ordine dei film tra cui scegliere. Non si mettono in cima i più votati: chi
 * vota non deve essere spinto verso ciò che già va forte. L'ordine è casuale a
 * ogni caricamento della pagina (il conteggio resta visibile accanto al film).
 */

/** Rimescola una copia della lista (Fisher-Yates). `casuale` dà numeri in [0, 1): si cambia solo nei test. */
export function mescola<T>(elementi: readonly T[], casuale: () => number = Math.random): T[] {
  const copia = [...elementi];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(casuale() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/** I candidati di una serata in ordine casuale, senza guardare i voti. */
export function ordinaCandidati<T>(candidati: readonly T[], casuale: () => number = Math.random): T[] {
  return mescola(candidati, casuale);
}
