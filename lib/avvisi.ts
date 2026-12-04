/**
 * Avviso per email di una serata: parte dalle 9:00 di Roma del giorno in cui
 * chiude il voto (7 giorni prima), una sola volta per persona. Le letture e le
 * scritture stanno dietro `Dipendenze`, così la regola si prova senza rete né database.
 */

import { avvisoDaInviare, promemoriaVotoDaInviare } from "@/lib/calendario";
import { testoAvvisoSerata, testoPromemoriaVoto } from "@/lib/email/avviso-serata";
import type { Lingua } from "@/lib/i18n";
import type { Messaggio } from "@/lib/email/resend";

export type FilmAvviso = {
  titolo: string;
  anno: number;
  paese: string | null;
  categoria: string | null;
  motivazione: string | null;
  regista: string | null;
};

export type SerataAvviso = {
  id: string;
  data: string;
  oraInizio: string | null;
  luogo: string | null;
  aCuraDi: string | null;
  /** Si può votare (e non è una serata ospite): solo allora ha senso il promemoria di voto. */
  votabile: boolean;
  /** Il film che il programma dà alla serata; null se la serata è vuota. */
  film: FilmAvviso | null;
};

export type Destinatario = { utenteId: string; email: string; lingua: Lingua };

export type Dipendenze = {
  serate: () => Promise<SerataAvviso[]>;
  /** Prenota e restituisce chi non ha ancora l'avviso di quella serata. */
  prenota: (serataId: string) => Promise<Destinatario[]>;
  /** Rimette in coda chi non ha ricevuto l'email. */
  annulla: (serataId: string, utenti: string[]) => Promise<void>;
  /** Come `prenota`, ma per il promemoria di voto: solo chi non ha votato la serata. */
  prenotaPromemoria: (serataId: string) => Promise<Destinatario[]>;
  annullaPromemoria: (serataId: string, utenti: string[]) => Promise<void>;
  invia: (messaggio: Messaggio) => Promise<void>;
};

export type EsitoAvvisi = { serate: number; inviati: number; falliti: number };

/** Spedisce a chi è stato prenotato; chi non riceve l'email viene rimesso in coda. */
async function spedisci(
  destinatari: Destinatario[],
  serataId: string,
  testo: (lingua: Lingua) => { oggetto: string; testo: string },
  invia: Dipendenze["invia"],
  annulla: Dipendenze["annulla"],
): Promise<{ inviati: number; falliti: number }> {
  const falliti: string[] = [];
  let inviati = 0;
  for (const d of destinatari) {
    try {
      await invia({ a: d.email, ...testo(d.lingua) });
      inviati += 1;
    } catch {
      falliti.push(d.utenteId);
    }
  }
  if (falliti.length > 0) await annulla(serataId, falliti);
  return { inviati, falliti: falliti.length };
}

/**
 * Prima gli avvisi (film scelto, 7 giorni prima), poi i promemoria di voto: il
 * tetto giornaliero sta nel database, quindi se i posti finiscono prima, i
 * promemoria restano indietro e chi non ha ricevuto l'avviso lo riceve il giorno dopo.
 */
export async function inviaAvvisi(adesso: Date, dip: Dipendenze): Promise<EsitoAvvisi> {
  const esito: EsitoAvvisi = { serate: 0, inviati: 0, falliti: 0 };
  const serate = await dip.serate();

  for (const serata of serate) {
    if (!serata.film || !avvisoDaInviare(serata.data, serata.oraInizio, adesso)) continue;
    const piena = { ...serata, film: serata.film };
    esito.serate += 1;
    const r = await spedisci(await dip.prenota(serata.id), serata.id, (l) => testoAvvisoSerata(l, piena), dip.invia, dip.annulla);
    esito.inviati += r.inviati;
    esito.falliti += r.falliti;
  }

  for (const serata of serate) {
    if (!serata.votabile || serata.aCuraDi !== null || !promemoriaVotoDaInviare(serata.data, adesso)) continue;
    const r = await spedisci(
      await dip.prenotaPromemoria(serata.id), serata.id, (l) => testoPromemoriaVoto(l, serata), dip.invia, dip.annullaPromemoria,
    );
    esito.inviati += r.inviati;
    esito.falliti += r.falliti;
  }
  return esito;
}
