/** Le dipendenze vere dell'avviso: client di servizio, programma e Resend. Server only. */

import { PAUSA_TRA_EMAIL_MS } from "@/config/limits";
import type { Dipendenze, Destinatario } from "@/lib/avvisi";
import { leggiVistaCalendario } from "@/lib/db/calendario";
import { erroreDb } from "@/lib/db/errore";
import { clientDiServizio } from "@/lib/db/servizio";
import { inviaEmail } from "@/lib/email/resend";
import type { Lingua } from "@/lib/i18n";
import { filmDellaSerata } from "@/lib/voto/programma";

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
          id: s.id, data: s.data, oraInizio: s.oraInizio, luogo: s.luogo, aCuraDi: s.aCuraDi,
          film: f
            ? { titolo: f.titolo, anno: f.anno, paese: f.paese, categoria: f.categoria, motivazione: f.motivazione, regista: f.regista }
            : null,
        };
      });
    },
    prenota: async (serataId) => {
      const r = await db.rpc("prenota_destinatari_avviso", { p_serata: serataId });
      if (r.error) throw erroreDb(r.error);
      return (r.data as Array<{ utente_id: string; email: string; lingua: Lingua }>).map(
        (d): Destinatario => ({ utenteId: d.utente_id, email: d.email, lingua: d.lingua }),
      );
    },
    annulla: async (serataId, utenti) => {
      const r = await db.rpc("annulla_prenotazione_avviso", { p_serata: serataId, p_utenti: utenti });
      if (r.error) throw erroreDb(r.error);
    },
    invia: async (m) => {
      if (!primo) await attendi(PAUSA_TRA_EMAIL_MS);
      primo = false;
      await inviaEmail(m);
    },
  };
}
