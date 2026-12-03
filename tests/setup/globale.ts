/**
 * Prima di tutti i test: ricrea lo shim e applica ogni migration, in ordine.
 * Se manca il database di prova, dice come avviarlo.
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { URL_DB_PROVA } from "./db";

export default async function globale(): Promise<void> {
  const client = new pg.Client({ connectionString: URL_DB_PROVA });
  try {
    await client.connect();
  } catch (errore) {
    throw new Error(
      `Database di prova non raggiungibile (${URL_DB_PROVA}). Avvia Postgres 16 in locale, ` +
        `vedi README "Prove senza Docker". Dettaglio: ${(errore as Error).message}`,
    );
  }
  try {
    await client.query(readFileSync(join(import.meta.dirname, "shim.sql"), "utf8"));
    const cartella = join(import.meta.dirname, "../../supabase/migrations");
    for (const nome of readdirSync(cartella).filter((f) => f.endsWith(".sql")).sort()) {
      try {
        await client.query(readFileSync(join(cartella, nome), "utf8"));
      } catch (errore) {
        throw new Error(`Migration ${nome} fallita: ${(errore as Error).message}`);
      }
    }
  } finally {
    await client.end();
  }
}
