"use server";

import { notFound, redirect } from "next/navigation";
import { clientServer } from "@/lib/db/server";
import { inserisciCodice } from "@/lib/db/presenze";
import { valutaFilm } from "@/lib/db/valutazioni";
import { ritiraVoto, votaSerata } from "@/lib/db/voti";
import { utenteAttuale } from "@/lib/auth/sessione";
import { eUuid } from "@/lib/rete";
import { registraErrore } from "@/lib/registro";

/** L'identità viene sempre dalla sessione: mai da un campo del modulo. */
async function conIdentita(formData: FormData) {
  const serataId = formData.get("serataId");
  if (!eUuid(serataId)) notFound();
  const utente = await utenteAttuale();
  if (!utente) redirect(`/accedi?dopo=${encodeURIComponent(`/serata/${serataId}`)}`);
  return { serataId, utente };
}

const torna = (serataId: string, esito: string) => redirect(`/serata/${serataId}?esito=${esito}`);

export async function votaAction(formData: FormData): Promise<void> {
  const { serataId } = await conIdentita(formData);
  const filmId = formData.get("filmId");
  if (!eUuid(filmId)) return torna(serataId, "film_non_votabile");
  let esito: string;
  try {
    const r = await votaSerata(await clientServer(), serataId, filmId);
    esito = r.ok ? "votoOk" : r.motivo;
  } catch (errore) {
    registraErrore("serata.vota", errore);
    esito = "errore";
  }
  torna(serataId, esito);
}

export async function togliVotoAction(formData: FormData): Promise<void> {
  const { serataId } = await conIdentita(formData);
  let esito: string;
  try {
    esito = (await ritiraVoto(await clientServer(), serataId)).ok ? "votoTolto" : "chiuso";
  } catch (errore) {
    registraErrore("serata.togliVoto", errore);
    esito = "errore";
  }
  torna(serataId, esito);
}

export async function codiceAction(formData: FormData): Promise<void> {
  const { serataId, utente } = await conIdentita(formData);
  let esito: string;
  try {
    const r = await inserisciCodice(utente.id, serataId, String(formData.get("codice") ?? ""), new Date());
    esito = r.ok ? "codiceOk" : r.motivo;
  } catch (errore) {
    registraErrore("serata.codice", errore);
    esito = "errore";
  }
  torna(serataId, esito);
}

export async function valutaAction(formData: FormData): Promise<void> {
  const { serataId, utente } = await conIdentita(formData);
  const voto = Number(String(formData.get("voto") ?? "").trim() || NaN);
  let esito: string;
  try {
    const r = await valutaFilm(utente.id, serataId, voto, new Date());
    esito = r.ok ? "valutazioneOk" : r.motivo;
  } catch (errore) {
    registraErrore("serata.valuta", errore);
    esito = "errore";
  }
  torna(serataId, esito);
}
