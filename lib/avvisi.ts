/**
 * Avviso per email di una serata: parte dalle 9:00 di Roma del giorno in cui
 * chiude il voto (7 giorni prima), una sola volta per persona. Le letture e le
 * scritture stanno dietro `Dipendenze`, così la regola si prova senza rete né database.
 */

import { avvisoDaInviare } from "@/lib/calendario";
import { testoAvvisoSerata } from "@/lib/email/avviso-serata";
import type { Lingua } from "@/lib/i18n";
import type { Messaggio } from "@/lib/email/resend";
import { registraErrore } from "@/lib/registro";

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
  invia: (messaggio: Messaggio) => Promise<void>;
};

export type EsitoAvvisi = { serate: number; inviati: number; falliti: number };

export async function inviaAvvisi(adesso: Date, dip: Dipendenze): Promise<EsitoAvvisi> {
  const esito: EsitoAvvisi = { serate: 0, inviati: 0, falliti: 0 };
  for (const serata of await dip.serate()) {
    if (!serata.film || !avvisoDaInviare(serata.data, serata.oraInizio, adesso)) continue;
    const piena = { ...serata, film: serata.film };
    esito.serate += 1;
    const falliti: string[] = [];
    for (const d of await dip.prenota(serata.id)) {
      try {
        await dip.invia({ a: d.email, ...testoAvvisoSerata(d.lingua, piena) });
        esito.inviati += 1;
      } catch (errore) {
        registraErrore("avvisi.invio", errore);
        falliti.push(d.utenteId);
      }
    }
    if (falliti.length > 0) {
      esito.falliti += falliti.length;
      await dip.annulla(serata.id, falliti);
    }
  }
  return esito;
}
