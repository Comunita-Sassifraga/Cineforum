/** Lingua, testi e identità per le pagine e le azioni del server. */

import { linguaCorrente } from "@/lib/lingua-corrente";
import { messaggi } from "@/lib/i18n";
import { utenteAttuale } from "@/lib/auth/sessione";

export async function contestoPagina() {
  const lingua = await linguaCorrente();
  return { lingua, t: messaggi(lingua), utente: await utenteAttuale() };
}

export type ParametriRicerca = Promise<Record<string, string | string[] | undefined>>;

export const primo = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);
