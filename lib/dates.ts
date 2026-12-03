/**
 * Date: l'unico posto in cui si calcola "oggi". Sempre Europe/Rome, mai UTC.
 * Le date sono stringhe ISO "YYYY-MM-DD", come la colonna `date`.
 */

import { FUSO_ORARIO } from "@/config/limits";

export type DataISO = string;

const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO_ORARIO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Data di calendario di un istante, vista da Europe/Rome. */
export function dataRoma(istante: Date): DataISO {
  return formatter.format(istante);
}

/** Oggi in Europe/Rome. `adesso` si passa solo dai test. */
export function oggiRoma(adesso: Date = new Date()): DataISO {
  return dataRoma(adesso);
}

/** Somma giorni interi a una data ISO, senza coinvolgere fusi orari. */
export function aggiungiGiorni(data: DataISO, giorni: number): DataISO {
  const [anno, mese, giorno] = data.split("-").map(Number);
  const d = new Date(Date.UTC(anno, mese - 1, giorno + giorni));
  return d.toISOString().slice(0, 10);
}

/** Giorno ISO della settimana: 1 = lunedì … 7 = domenica. */
export function giornoSettimana(data: DataISO): number {
  const [anno, mese, giorno] = data.split("-").map(Number);
  const domenicaZero = new Date(Date.UTC(anno, mese - 1, giorno)).getUTCDay();
  return domenicaZero === 0 ? 7 : domenicaZero;
}

/** Giorni di calendario da `da` a `a` (negativi se `a` precede `da`). */
export function giorniTra(da: DataISO, a: DataISO): number {
  const ms = (d: DataISO) => {
    const [anno, mese, giorno] = d.split("-").map(Number);
    return Date.UTC(anno, mese - 1, giorno);
  };
  return Math.round((ms(a) - ms(da)) / 86_400_000);
}

/** "mercoledì 20 gennaio", nella lingua di chi legge. Il giorno non si sposta mai di fuso. */
export function formattaData(data: DataISO, lingua: string): string {
  const [anno, mese, giorno] = data.split("-").map(Number);
  return new Intl.DateTimeFormat(lingua, {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(Date.UTC(anno, mese - 1, giorno)));
}
