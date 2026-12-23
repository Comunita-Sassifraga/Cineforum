/**
 * Pulizia notturna: toglie gli accessi mai completati e gli account senza
 * accessi da MESI_INATTIVITA_ACCOUNT mesi. La chiama una volta per notte
 * il programmatore di orari (.github/workflows/pulizie.yml) con il segreto
 * condiviso: una richiesta senza il bearer giusto è rifiutata prima di leggere
 * o scrivere qualsiasi cosa. La risposta contiene solo un conteggio.
 * Già che c'è, completa l'id di TMDB dei film che non lo hanno (per la scheda).
 *
 * A mano, in sviluppo:
 *   curl -H "Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/mestieri/pulizie
 */

import { MESI_INATTIVITA_ACCOUNT, ORE_RICHIESTE_INCOMPLETE } from "@/config/limits";
import { erroreDb } from "@/lib/db/errore";
import { clientDiServizio } from "@/lib/db/servizio";
import { completaIdTmdb } from "@/lib/db/schede";
import { rifiutaSenzaSegreto } from "@/lib/mestieri";
import { registraErrore } from "@/lib/registro";

export const dynamic = "force-dynamic";

export async function GET(richiesta: Request): Promise<Response> {
  const rifiuto = rifiutaSenzaSegreto(richiesta);
  if (rifiuto) return rifiuto;

  const servizio = clientDiServizio();
  const incompleti = await servizio.rpc("pulisci_accessi_incompleti", { p_ore: ORE_RICHIESTE_INCOMPLETE });
  if (incompleti.error) {
    registraErrore("mestieri.pulizie.incompleti", erroreDb(incompleti.error));
    return Response.json({ ok: false }, { status: 500 });
  }
  const inattivi = await servizio.rpc("pulisci_account_inattivi", { p_mesi: MESI_INATTIVITA_ACCOUNT });
  if (inattivi.error) {
    registraErrore("mestieri.pulizie.inattivi", erroreDb(inattivi.error));
    return Response.json({ ok: false }, { status: 500 });
  }
  // Al meglio possibile: non fa mai fallire la pulizia.
  const schede = await completaIdTmdb();
  return Response.json({ ok: true, rimossi: incompleti.data, inattivi: inattivi.data, schede });
}
