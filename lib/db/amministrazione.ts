/**
 * Amministrazione. Funzioni SQL riservate al backend: chi chiama (la pagina
 * /amministrazione) ha già verificato la sessione e passa l'identità di quella
 * persona. L'amministratore non vede mai gli indirizzi email.
 */

import { erroreDb } from "@/lib/db/errore";
import { clientDiServizio } from "@/lib/db/servizio";

async function chiama(nome: string, argomenti: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await clientDiServizio().rpc(nome, argomenti);
  if (error) throw erroreDb(error);
  return data;
}

export async function apriSerataAlVoto(amministratoreId: string, serataId: string): Promise<void> {
  await chiama("apri_serata_al_voto", { p_amministratore: amministratoreId, p_serata: serataId });
}

export async function impostaSerata(
  amministratoreId: string,
  serataId: string,
  dati: { oraInizio: string | null; luogo: string | null },
): Promise<void> {
  await chiama("imposta_serata", {
    p_amministratore: amministratoreId,
    p_serata: serataId,
    p_ora: dati.oraInizio,
    p_luogo: dati.luogo,
  });
}

/** Cancella la persona, il suo profilo, i voti, le presenze e le valutazioni. */
export async function rimuoviUtente(amministratoreId: string, utenteId: string): Promise<void> {
  await chiama("rimuovi_utente", { p_amministratore: amministratoreId, p_utente: utenteId });
}

export type PropostaInAttesa = {
  id: string; titolo: string; anno: number; paese: string | null; motivazione: string | null; categoria: string | null; link: string | null;
};

export async function proposteInAttesa(amministratoreId: string): Promise<PropostaInAttesa[]> {
  return (await chiama("proposte_in_attesa", { p_amministratore: amministratoreId })) as PropostaInAttesa[];
}

export type Persona = { id: string; nome_pubblico: string | null; creato_il: string; ultimo_accesso: string };

export async function elencoPersone(amministratoreId: string): Promise<Persona[]> {
  return (await chiama("elenco_persone", { p_amministratore: amministratoreId })) as Persona[];
}
