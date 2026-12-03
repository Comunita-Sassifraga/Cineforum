/**
 * Pulizia notturna degli accessi mai completati. La chiama una volta per notte
 * il programmatore di orari (.github/workflows/pulizie.yml) con il segreto
 * condiviso: una richiesta senza il bearer giusto è rifiutata prima di leggere
 * o scrivere qualsiasi cosa. La risposta contiene solo un conteggio.
 *
 * A mano, in sviluppo:
 *   curl -H "Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/mestieri/pulizie
 */

import { ORE_RICHIESTE_INCOMPLETE } from "@/config/limits";
import { clientDiServizio } from "@/lib/db/servizio";
import { rifiutaSenzaSegreto } from "@/lib/mestieri";

export const dynamic = "force-dynamic";

export async function GET(richiesta: Request): Promise<Response> {
  const rifiuto = rifiutaSenzaSegreto(richiesta);
  if (rifiuto) return rifiuto;

  const { data, error } = await clientDiServizio().rpc("pulisci_accessi_incompleti", {
    p_ore: ORE_RICHIESTE_INCOMPLETE,
  });
  if (error) return Response.json({ ok: false }, { status: 500 });
  return Response.json({ ok: true, rimossi: data });
}
