"use server";

import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sonoAmministratore } from "@/lib/auth/ruoli";
import { utenteAttuale } from "@/lib/auth/sessione";
import { apriSerataAlVoto, impostaSerata, rimuoviUtente } from "@/lib/db/amministrazione";
import { decidiFilm, type Decisione } from "@/lib/db/film";
import { scaricaLocandinaFilm } from "@/lib/db/locandine";
import { generaCodicePresenza } from "@/lib/db/presenze";
import { clientServer } from "@/lib/db/server";
import { registraErrore } from "@/lib/registro";
import { eUuid } from "@/lib/rete";

/** Ogni azione riparte dalla sessione: chi non è amministratore trova "pagina non trovata". */
async function amministratore() {
  const utente = await utenteAttuale();
  if (!utente) redirect("/accedi?dopo=%2Famministrazione");
  const client = await clientServer();
  if (!(await sonoAmministratore(client))) notFound();
  return { id: utente.id, client };
}

async function esegui(lavoro: () => Promise<void>, dopo = "/amministrazione"): Promise<void> {
  let esito = "fatto";
  try {
    await lavoro();
  } catch (errore) {
    registraErrore("amministrazione", errore);
    esito = "errore";
  }
  revalidatePath("/", "layout");
  redirect(`${dopo}${dopo.includes("?") ? "&" : "?"}esito=${esito}`);
}

const identificativo = (formData: FormData, nome: string): string => {
  const valore = formData.get(nome);
  if (!eUuid(valore)) notFound();
  return valore;
};

export async function decidiAction(formData: FormData): Promise<void> {
  const { client } = await amministratore();
  const filmId = identificativo(formData, "filmId");
  const decisione = String(formData.get("decisione"));
  if (!["approva", "rifiuta", "ritira"].includes(decisione)) notFound();
  await esegui(async () => {
    await decidiFilm(client, filmId, decisione as Decisione);
    // Locandina al meglio possibile: se TMDB non risponde, la decisione vale lo stesso.
    if (decisione === "approva") await scaricaLocandinaFilm(filmId);
  });
}

/** Cerca (o rinnova) la locandina di un film già approvato. Senza esito utile torna «errore». */
export async function cercaLocandinaAction(formData: FormData): Promise<void> {
  await amministratore();
  const filmId = identificativo(formData, "filmId");
  await esegui(async () => {
    if (!(await scaricaLocandinaFilm(filmId))) throw new Error("locandina non trovata");
  });
}

export async function apriAlVotoAction(formData: FormData): Promise<void> {
  const { id } = await amministratore();
  const serataId = identificativo(formData, "serataId");
  await esegui(() => apriSerataAlVoto(id, serataId));
}

export async function impostaSerataAction(formData: FormData): Promise<void> {
  const { id } = await amministratore();
  const serataId = identificativo(formData, "serataId");
  const ora = String(formData.get("ora") ?? "").trim();
  const luogo = String(formData.get("luogo") ?? "").trim();
  await esegui(() => impostaSerata(id, serataId, { oraInizio: ora === "" ? null : ora, luogo: luogo === "" ? null : luogo }));
}

/** Il codice si crea (o si ritrova) solo a richiesta, e si legge sulla pagina successiva. */
export async function mostraCodiceAction(formData: FormData): Promise<void> {
  const { id } = await amministratore();
  const serataId = identificativo(formData, "serataId");
  try {
    await generaCodicePresenza(id, serataId);
  } catch (errore) {
    registraErrore("amministrazione.codice", errore);
    redirect("/amministrazione?esito=errore");
  }
  redirect(`/amministrazione?codice=${serataId}`);
}

export async function rimuoviPersonaAction(formData: FormData): Promise<void> {
  const { id } = await amministratore();
  const utenteId = identificativo(formData, "utenteId");
  if (formData.get("conferma") !== "on") redirect("/amministrazione?esito=non_valido");
  await esegui(() => rimuoviUtente(id, utenteId));
}
