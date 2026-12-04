/** Le dipendenze vere dell'avviso: client di servizio, programma e Resend. Server only. */

import { EMAIL_AVVISI_MAX_AL_GIORNO, PAUSA_TRA_EMAIL_MS } from "@/config/limits";
import type { Dipendenze, Destinatario } from "@/lib/avvisi";
import { leggiVistaCalendario } from "@/lib/db/calendario";
import { erroreDb } from "@/lib/db/errore";
import { clientDiServizio } from "@/lib/db/servizio";
import { inviaEmail } from "@/lib/email/resend";
import type { Lingua } from "@/lib/i18n";
import { filmDellaSerata } from "@/lib/voto/programma";

type Client = ReturnType<typeof clientDiServizio>;

async function prenotaCon(
  db: Client,
  funzione: "prenota_destinatari_avviso" | "prenota_destinatari_promemoria",
  serataId: string,
): Promise<Destinatario[]> {
  const r = await db.rpc(funzione, { p_serata: serataId, p_tetto: EMAIL_AVVISI_MAX_AL_GIORNO });
  if (r.error) throw erroreDb(r.error);
  return (r.data as Array<{ utente_id: string; email: string; lingua: Lingua }>).map(
    (d): Destinatario => ({ utenteId: d.utente_id, email: d.email, lingua: d.lingua }),
  );
}

async function annullaCon(
  db: Client,
  funzione: "annulla_prenotazione_avviso" | "annulla_prenotazione_promemoria",
  serataId: string,
  utenti: string[],
): Promise<void> {
  const r = await db.rpc(funzione, { p_serata: serataId, p_utenti: utenti });
  if (r.error) throw erroreDb(r.error);
}

const attendi = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function dipendenzeReali(): Dipendenze {
  const db = clientDiServizio();
  let primo = true;
  return {
    serate: async () => {
      const vista = await leggiVistaCalendario();
      return vista.serate.map((s) => {
        const filmId = filmDellaSerata(vista.programma, s.id);
        const f = vista.film.find((x) => x.id === filmId);
        return {
          id: s.id, data: s.data, oraInizio: s.oraInizio, luogo: s.luogo, aCuraDi: s.aCuraDi, votabile: s.votabile,
          film: f
            ? { titolo: f.titolo, anno: f.anno, paese: f.paese, categoria: f.categoria, motivazione: f.motivazione, regista: f.regista }
            : null,
        };
      });
    },
    prenota: (serataId) => prenotaCon(db, "prenota_destinatari_avviso", serataId),
    annulla: (serataId, utenti) => annullaCon(db, "annulla_prenotazione_avviso", serataId, utenti),
    prenotaPromemoria: (serataId) => prenotaCon(db, "prenota_destinatari_promemoria", serataId),
    annullaPromemoria: (serataId, utenti) => annullaCon(db, "annulla_prenotazione_promemoria", serataId, utenti),
    invia: async (m) => {
      if (!primo) await attendi(PAUSA_TRA_EMAIL_MS);
      primo = false;
      await inviaEmail(m);
    },
  };
}
