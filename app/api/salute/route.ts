/**
 * Il sito sta bene? 200 se il programma gira e il database risponde, 503 se no.
 * Pubblica: la chiamano la sorveglianza (.github/workflows/sorveglianza.yml) e
 * un eventuale servizio esterno. Non dice perché: il motivo sta nel registro.
 */

import { controllaDatabase } from "@/lib/db/salute";
import { registraErrore } from "@/lib/registro";

export const dynamic = "force-dynamic";

const NON_CONSERVARE = { "cache-control": "no-store" };

export async function GET(): Promise<Response> {
  try {
    await controllaDatabase();
    return Response.json({ ok: true }, { headers: NON_CONSERVARE });
  } catch (errore) {
    registraErrore("salute", errore);
    return Response.json({ ok: false }, { status: 503, headers: NON_CONSERVARE });
  }
}
