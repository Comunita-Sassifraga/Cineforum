/**
 * Diritti della persona sui propri dati: cancellare l'account, scegliere il
 * nome pubblico e scaricarne una copia. Chi chiama (azione di /impostazioni) ha già verificato la
 * sessione e passa l'id di quella persona.
 */

import { erroreDb } from "@/lib/db/errore";
import type { Client } from "@/lib/db/client";
import { clientDiServizio } from "@/lib/db/servizio";
import { validaNomePubblico } from "@/lib/nome-pubblico";

/** Cancella la persona, il suo profilo, i voti, le presenze e le valutazioni. */
export async function cancellaMioAccount(utenteId: string): Promise<void> {
  const { error } = await clientDiServizio().rpc("cancella_mio_account", { p_utente: utenteId });
  if (error) throw erroreDb(error);
}

/**
 * Imposta (o toglie, con null o vuoto) il nome pubblico. Col client della
 * persona: le RLS le lasciano modificare solo la propria riga.
 */
export async function impostaNomePubblico(
  client: Client,
  utenteId: string,
  nome: string | null,
): Promise<{ ok: boolean }> {
  const verifica = validaNomePubblico(nome);
  if (!verifica.ok) return { ok: false };
  const { error } = await client
    .from("utenti")
    .update({ nome_pubblico: verifica.nome, mostra_nome_pubblico: verifica.nome !== null })
    .eq("id", utenteId);
  return { ok: !error };
}

/** Il nome pubblico attuale, o null. */
export async function nomePubblicoAttuale(client: Client, utenteId: string): Promise<string | null> {
  const { data, error } = await client.from("utenti").select("nome_pubblico").eq("id", utenteId).maybeSingle();
  if (error) throw erroreDb(error);
  return (data as { nome_pubblico: string | null } | null)?.nome_pubblico ?? null;
}

/**
 * Tutto ciò che il sito conserva sulla persona (profilo, voti, presenze,
 * valutazioni, proposte), in un solo documento. Col client della persona: la
 * funzione del database legge solo i dati di chi la chiama.
 */
export async function mieiDati(client: Client): Promise<unknown> {
  const { data, error } = await client.rpc("miei_dati");
  if (error) throw erroreDb(error);
  return data;
}
