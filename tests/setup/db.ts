/**
 * Accesso al database di prova (Postgres 16 locale + shim, ruling R1).
 * `come()` esegue una transazione con il ruolo e l'identità voluti, come fa
 * PostgREST con il token di una persona: `set local role` + `auth.uid()`.
 */

import pg from "pg";

export const URL_DB_PROVA =
  process.env.TEST_DATABASE_URL ?? "postgres://postgres@127.0.0.1:54329/cineforum_test";

export const pool = new pg.Pool({ connectionString: URL_DB_PROVA, max: 4 });

export type Ruolo = "anon" | "authenticated" | "service_role";

export type Esegui = <R extends pg.QueryResultRow = Record<string, unknown>>(
  sql: string,
  parametri?: unknown[],
) => Promise<R[]>;

/** Una transazione con ruolo e identità; fa commit se la funzione termina, rollback se lancia. */
export async function come<T>(
  ruolo: Ruolo,
  utenteId: string | null,
  lavoro: (q: Esegui) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query(`set local role ${ruolo}`);
    await client.query("select set_config('request.jwt.claim.sub', $1, true)", [utenteId ?? ""]);
    const q: Esegui = async (sql, parametri) => (await client.query(sql, parametri)).rows as never;
    const esito = await lavoro(q);
    await client.query("commit");
    return esito;
  } catch (errore) {
    await client.query("rollback");
    throw errore;
  } finally {
    client.release();
  }
}

/** Come il proprietario del database: per preparare i dati e per leggere ciò che le RLS nascondono. */
export const admin: Esegui = async (sql, parametri) => (await pool.query(sql, parametri)).rows as never;

/** Crea una persona in `auth.users`. Confermata di default: il profilo nasce alla conferma. */
export async function creaUtente(email: string, opzioni: { confermato?: boolean } = {}): Promise<string> {
  const confermato = opzioni.confermato ?? true;
  const righe = await admin<{ id: string }>(
    `insert into auth.users (email, email_confirmed_at) values ($1, ${confermato ? "now()" : "null"}) returning id`,
    [email],
  );
  return righe[0].id;
}

/** Indirizzo univoco per ogni chiamata, così i file di test non si pestano i piedi. */
let contatore = 0;
export function emailUnica(prefisso = "persona"): string {
  contatore += 1;
  return `${prefisso}.${process.pid}.${contatore}@example.test`;
}
