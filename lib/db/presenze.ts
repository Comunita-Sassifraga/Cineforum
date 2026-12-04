/**
 * Codice di presenza. Sottile: i controlli stanno nelle funzioni SQL, che si
 * possono chiamare solo col client di servizio. Chi chiama (azione del server)
 * deve prima aver verificato la sessione e passa l'identità di quella persona,
 * mai un valore preso dalla richiesta.
 */

import { erroreDb } from "@/lib/db/errore";
import { clientDiServizio } from "@/lib/db/servizio";

export type EsitoCodice =
  | { ok: true }
  | { ok: false; motivo: "codice_errato" | "fuori_orario" | "troppi_tentativi" };

/** Solo amministratori: per chiunque altro la funzione SQL rifiuta e qui si lancia. */
export async function generaCodicePresenza(amministratoreId: string, serataId: string): Promise<string> {
  const { data, error } = await clientDiServizio().rpc("genera_codice_presenza", {
    p_amministratore: amministratoreId,
    p_serata: serataId,
  });
  if (error) throw erroreDb(error);
  return data as string;
}

export async function inserisciCodice(
  utenteId: string,
  serataId: string,
  codice: string,
  adesso: Date,
): Promise<EsitoCodice> {
  const { data, error } = await clientDiServizio().rpc("inserisci_codice", {
    p_utente: utenteId,
    p_serata: serataId,
    p_codice: codice,
    p_adesso: adesso.toISOString(),
  });
  if (error) throw erroreDb(error);
  if (data === "ok") return { ok: true };
  return { ok: false, motivo: data as "codice_errato" | "fuori_orario" | "troppi_tentativi" };
}
