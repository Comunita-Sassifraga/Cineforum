"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { esci } from "@/lib/auth/accesso";
import { utenteAttuale } from "@/lib/auth/sessione";
import { cancellaMioAccount, impostaAvvisiEmail, impostaNomePubblico } from "@/lib/db/diritti";
import { clientServer } from "@/lib/db/server";
import { registraErrore } from "@/lib/registro";

/** L'identità viene sempre dalla sessione, mai da un campo del modulo. */
async function persona() {
  const utente = await utenteAttuale();
  if (!utente) redirect("/accedi?dopo=%2Fimpostazioni");
  return utente;
}

export async function salvaNomeAction(formData: FormData): Promise<void> {
  const utente = await persona();
  let esito = "fatto";
  try {
    const r = await impostaNomePubblico(await clientServer(), utente.id, String(formData.get("nome") ?? ""));
    if (!r.ok) esito = "nome_non_valido";
  } catch (errore) {
    registraErrore("impostazioni.nome", errore);
    esito = "errore";
  }
  revalidatePath("/", "layout");
  redirect(`/impostazioni?esito=${esito}`);
}

export async function salvaAvvisiAction(formData: FormData): Promise<void> {
  const utente = await persona();
  let esito = "fatto";
  try {
    const r = await impostaAvvisiEmail(await clientServer(), utente.id, formData.get("avvisi") === "on");
    if (!r.ok) esito = "errore";
  } catch (errore) {
    registraErrore("impostazioni.avvisi", errore);
    esito = "errore";
  }
  redirect(`/impostazioni?esito=${esito}`);
}

export async function cancellaAccountAction(formData: FormData): Promise<void> {
  const utente = await persona();
  if (formData.get("conferma") !== "on") redirect("/impostazioni?esito=non_valido");
  try {
    await cancellaMioAccount(utente.id);
  } catch (errore) {
    registraErrore("impostazioni.cancella", errore);
    redirect("/impostazioni?esito=errore");
  }
  // L'account non c'è più: si chiude la sessione che ne restava nel browser.
  try {
    await esci(await clientServer());
  } catch {
    // La sessione è comunque invalida: nessun danno.
  }
  redirect("/");
}
