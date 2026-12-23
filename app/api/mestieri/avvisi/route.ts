/**
 * Avviso per email di ogni serata, 7 giorni prima (dalle 9:00 di Roma del
 * giorno in cui chiude il voto). La chiama il programmatore di orari
 * (.github/workflows/avvisi.yml) con il segreto condiviso: senza il bearer
 * giusto la richiesta è rifiutata prima di leggere o scrivere. La risposta
 * contiene solo conteggi, mai indirizzi.
 *
 * A mano, in sviluppo:
 *   curl -H "Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/mestieri/avvisi
 */

import { inviaAvvisi } from "@/lib/avvisi";
import { dipendenzeReali } from "@/lib/db/avvisi";
import { rifiutaSenzaSegreto } from "@/lib/mestieri";
import { registraErrore } from "@/lib/registro";

export const dynamic = "force-dynamic";

export async function GET(richiesta: Request): Promise<Response> {
  const rifiuto = rifiutaSenzaSegreto(richiesta);
  if (rifiuto) return rifiuto;
  try {
    const esito = await inviaAvvisi(new Date(), dipendenzeReali());
    return Response.json({ ok: true, ...esito });
  } catch (errore) {
    registraErrore("mestieri.avvisi", errore);
    return Response.json({ ok: false }, { status: 500 });
  }
}
