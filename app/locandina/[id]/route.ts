/**
 * Serve la locandina di un film dal nostro dominio: i visitatori non parlano
 * mai con TMDB. Pubblica, ma solo per i film approvati (lo decide
 * `leggiLocandina`).
 */

import { leggiLocandina } from "@/lib/db/locandine";
import { eUuid } from "@/lib/rete";

export async function GET(_richiesta: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  if (!eUuid(id)) return new Response("Non trovata", { status: 404 });
  const locandina = await leggiLocandina(id);
  if (!locandina) return new Response("Non trovata", { status: 404 });
  return new Response(locandina.dati as BodyInit, {
    headers: {
      "content-type": locandina.tipo,
      "cache-control": "public, max-age=86400",
      "x-content-type-options": "nosniff",
    },
  });
}
