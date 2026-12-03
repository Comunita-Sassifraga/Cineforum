/** Ciò che una persona può leggere di sé, attraverso le funzioni SQL (le tabelle sono chiuse). */

import type { Client } from "@/lib/db/client";

export type StatoProposta = "in_attesa" | "approvato" | "rifiutato" | "ritirato";

export async function miaPresenza(client: Client, serataId: string): Promise<boolean> {
  const { data, error } = await client.rpc("mia_presenza", { p_serata: serataId });
  if (error) throw new Error(error.message);
  return data === true;
}

export async function miaValutazione(client: Client, serataId: string): Promise<number | null> {
  const { data, error } = await client.rpc("mia_valutazione", { p_serata: serataId });
  if (error) throw new Error(error.message);
  return typeof data === "number" ? data : null;
}

export async function mieProposte(client: Client): Promise<Array<{ titolo: string; stato: StatoProposta }>> {
  const { data, error } = await client.rpc("mie_proposte");
  if (error) throw new Error(error.message);
  return (data ?? []) as Array<{ titolo: string; stato: StatoProposta }>;
}
