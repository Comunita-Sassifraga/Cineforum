/**
 * Le regole del tempo del cineforum. Funzioni pure: l'istante "adesso" si passa
 * sempre dal chiamante. Tutto ciò che è "mezzanotte" o "ora d'inizio" è ora di
 * Roma, quindi si calcola con Intl e non con somme di 24 ore (cambio d'ora del
 * 28 marzo 2027).
 */

import {
  GIORNI_CHIUSURA_VOTO,
  GIORNI_MODIFICA_VALUTAZIONE,
} from "@/config/cineforum";
import { FUSO_ORARIO, GIORNI_AVVISO_SERATA, ORA_INIZIO_SERATA, ORA_INVIO_AVVISO } from "@/config/limits";
import { aggiungiGiorni, giorniTra, oggiRoma, type DataISO } from "@/lib/dates";

const parti = new Intl.DateTimeFormat("en-US", {
  timeZone: FUSO_ORARIO,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** Scarto di Roma da UTC, in millisecondi, a un dato istante. */
function scartoRoma(istante: number): number {
  const p = Object.fromEntries(
    parti.formatToParts(new Date(istante)).map((x) => [x.type, x.value]),
  );
  const locale = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return locale - Math.floor(istante / 1000) * 1000;
}

/** L'istante in cui a Roma sono le `ora` ("HH:MM") della `data`. */
function istanteRoma(data: DataISO, ora = "00:00"): Date {
  const [anno, mese, giorno] = data.split("-").map(Number);
  const [h, m] = ora.split(":").map(Number);
  const come_UTC = Date.UTC(anno, mese - 1, giorno, h, m);
  let istante = come_UTC - scartoRoma(come_UTC);
  istante = come_UTC - scartoRoma(istante); // secondo passaggio: vicino al cambio d'ora
  return new Date(istante);
}

/** Le date delle serate, da `prima` ogni `passoGiorni` fino a `ultima` inclusa. */
export function generaDateSerate(prima: DataISO, passoGiorni: number, ultima: DataISO): DataISO[] {
  const date: DataISO[] = [];
  for (let d = prima; d <= ultima; d = aggiungiGiorni(d, passoGiorni)) date.push(d);
  return date;
}

/** Quando si chiude il voto: mezzanotte di Roma, 7 giorni di calendario prima della serata. */
export function chiusuraVoto(dataSerata: DataISO): Date {
  return istanteRoma(aggiungiGiorni(dataSerata, -GIORNI_CHIUSURA_VOTO));
}

/** Il voto è aperto fino all'istante di chiusura, escluso. */
export function votoAperto(dataSerata: DataISO, adesso: Date): boolean {
  return adesso.getTime() < chiusuraVoto(dataSerata).getTime();
}

/** Quando si può inserire il codice di presenza: dall'ora d'inizio (o dalla mezzanotte) a fine giornata. */
export function finestraCodice(
  dataSerata: DataISO,
  oraInizio: string | null,
): { da: Date; a: Date } {
  const da = istanteRoma(dataSerata, oraInizio ?? "00:00");
  const a = new Date(istanteRoma(aggiungiGiorni(dataSerata, 1)).getTime() - 1);
  return { da, a };
}

/** Primo istante in cui la valutazione non si può più cambiare (esclusivo). */
export function fineModificaValutazione(dataSerata: DataISO): Date {
  return istanteRoma(aggiungiGiorni(dataSerata, GIORNI_MODIFICA_VALUTAZIONE + 1));
}

/**
 * Stato del voto per chi guarda: aperto o chiuso e, se aperto, quanti giorni di
 * calendario (Roma) mancano alla chiusura. 1 vuol dire che oggi è l'ultimo giorno.
 */
export function statoVoto(
  dataSerata: DataISO,
  adesso: Date,
): { aperto: boolean; giorniAllaChiusura: number } {
  if (!votoAperto(dataSerata, adesso)) return { aperto: false, giorniAllaChiusura: 0 };
  return {
    aperto: true,
    giorniAllaChiusura: giorniTra(oggiRoma(adesso), aggiungiGiorni(dataSerata, -GIORNI_CHIUSURA_VOTO)),
  };
}

/**
 * L'avviso di una serata va spedito dalle 9:00 di Roma del giorno in cui chiude
 * il voto fino all'ora d'inizio: se un giorno il programmatore salta, quello
 * dopo recupera, ma a serata iniziata l'avviso non ha più senso.
 */
export function avvisoDaInviare(dataSerata: DataISO, oraInizio: string | null, adesso: Date): boolean {
  const ora = String(ORA_INVIO_AVVISO).padStart(2, "0") + ":00";
  const da = istanteRoma(aggiungiGiorni(dataSerata, -GIORNI_AVVISO_SERATA), ora);
  const fine = istanteRoma(dataSerata, oraInizio ?? ORA_INIZIO_SERATA);
  return adesso.getTime() >= da.getTime() && adesso.getTime() < fine.getTime();
}

/**
 * Promemoria «il voto chiude stanotte»: dalle 9:00 di Roma dell'ultimo giorno in
 * cui si può votare fino alla chiusura (mezzanotte). Se il programmatore salta
 * quella mattina, parte più tardi lo stesso giorno, non dopo.
 */
export function promemoriaVotoDaInviare(dataSerata: DataISO, adesso: Date): boolean {
  const ora = String(ORA_INVIO_AVVISO).padStart(2, "0") + ":00";
  const da = istanteRoma(aggiungiGiorni(dataSerata, -(GIORNI_CHIUSURA_VOTO + 1)), ora);
  return adesso.getTime() >= da.getTime() && adesso.getTime() < chiusuraVoto(dataSerata).getTime();
}
