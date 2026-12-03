import { NextResponse, type NextRequest } from "next/server";
import { isTipoLink, verificaLink } from "@/lib/auth/accesso";
import { URL_APP } from "@/config/limits";
import { clientServer } from "@/lib/db/server";
import { percorsoInterno } from "@/lib/rete";

/** Qui arriva chi apre il link dell'email: il codice si consuma alla prima apertura. */
export async function GET(richiesta: NextRequest) {
  const parametri = richiesta.nextUrl.searchParams;
  const tokenHash = parametri.get("token_hash");
  const tipo = parametri.get("type");
  const dopo = percorsoInterno(parametri.get("dopo"));

  if (tokenHash && isTipoLink(tipo)) {
    const esito = await verificaLink(await clientServer(), { tokenHash, tipo });
    if (esito.ok) return NextResponse.redirect(new URL(dopo, URL_APP));
  }
  return NextResponse.redirect(new URL("/accedi?esito=linkNonValido", URL_APP));
}
