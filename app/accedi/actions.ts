"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { richiediLink } from "@/lib/auth/accesso";
import { clientServer } from "@/lib/db/server";
import { envServer } from "@/lib/env";
import { linguaCorrente } from "@/lib/lingua-corrente";
import { percorsoInterno, reteDa } from "@/lib/rete";

/** LIMITE e INVIATO si mostrano con la stessa frase: non si rivela se l'indirizzo ha un account. */
export async function richiediAccesso(formData: FormData): Promise<void> {
  const email = String(formData.get("email") ?? "");
  const dopo = percorsoInterno(String(formData.get("dopo") ?? ""));

  const esito = await richiediLink(await clientServer(), {
    email,
    rete: reteDa(await headers()),
    chiaveImpronte: envServer().chiaveImpronte,
    lingua: await linguaCorrente(),
  });
  const codice = esito === "INVIATO" || esito === "LIMITE" ? "inviato" : esito === "EMAIL_NON_VALIDA" ? "emailNonValida" : "errore";
  redirect(`/accedi?esito=${codice}&dopo=${encodeURIComponent(dopo)}`);
}
