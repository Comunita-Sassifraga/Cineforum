/**
 * Scarica i miei dati: un file JSON con ciò che il sito conserva sulla persona
 * collegata (diritto di avere una copia dei propri dati). Chi non è collegato
 * va all'accesso e torna alle impostazioni. Il file non si conserva da nessuna
 * parte: né nella copia locale, né nelle copie intermedie.
 */

import { NextResponse } from "next/server";
import { utenteAttuale } from "@/lib/auth/sessione";
import { mieiDati } from "@/lib/db/diritti";
import { clientServer } from "@/lib/db/server";
import { registraErrore } from "@/lib/registro";

export const dynamic = "force-dynamic";

const NOME_FILE = "film-club-i-miei-dati.json";

export async function GET(richiesta: Request): Promise<Response> {
  if (!(await utenteAttuale())) {
    return NextResponse.redirect(new URL("/accedi?dopo=%2Fimpostazioni", richiesta.url), 303);
  }
  try {
    const dati = await mieiDati(await clientServer());
    return new Response(JSON.stringify(dati, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="${NOME_FILE}"`,
        "cache-control": "no-store",
      },
    });
  } catch (errore) {
    registraErrore("impostazioni.dati", errore);
    return Response.json({ ok: false }, { status: 500 });
  }
}
