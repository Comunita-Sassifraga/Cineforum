/** Il database risponde? Una riga di una vista pubblica, con un tempo massimo. Server only. */

import { MAX_ATTESA_SALUTE_MS } from "@/config/limits";
import { erroreDb } from "@/lib/db/errore";
import { clientDiServizio } from "@/lib/db/servizio";

export async function controllaDatabase(): Promise<void> {
  const { error } = await clientDiServizio()
    .from("serate_pubbliche")
    .select("id")
    .limit(1)
    .abortSignal(AbortSignal.timeout(MAX_ATTESA_SALUTE_MS));
  if (error) throw erroreDb(error);
}
