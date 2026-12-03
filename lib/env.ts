/**
 * Ambiente del server. Nessun valore finisce mai nel browser: l'app parla con
 * Supabase solo dal server, quindi nessuna variabile ha il prefisso NEXT_PUBLIC_.
 */

export type EnvServer = {
  supabase: { url: string; anonKey: string };
  /** Segreto delle impronte del limite di richieste (lib/auth/impronte.ts). */
  chiaveImpronte: string;
};

let cache: EnvServer | undefined;

export function envServer(): EnvServer {
  if (cache) return cache;
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  const chiaveImpronte = process.env.CHIAVE_IMPRONTE_ACCESSO;
  const mancanti = [
    !url && "SUPABASE_URL",
    !anonKey && "SUPABASE_ANON_KEY",
    !chiaveImpronte && "CHIAVE_IMPRONTE_ACCESSO",
  ].filter(Boolean);
  if (mancanti.length > 0 || !url || !anonKey || !chiaveImpronte) {
    throw new Error(`Variabili d'ambiente mancanti: ${mancanti.join(", ")} (vedi .env.local.example)`);
  }
  cache = { supabase: { url, anonKey }, chiaveImpronte };
  return cache;
}

export type EnvServizio = {
  url: string;
  /** Chiave di backend: salta le RLS, non arriva mai a un browser. */
  serviceRoleKey: string;
};

/** Identità di backend, per ciò che nessuna persona collegata può fare (pulizie notturne). */
export function envServizio(): EnvServizio {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const mancanti = [!url && "SUPABASE_URL", !serviceRoleKey && "SUPABASE_SERVICE_ROLE_KEY"].filter(
    Boolean,
  );
  if (mancanti.length > 0 || !url || !serviceRoleKey) {
    throw new Error(`Variabili d'ambiente mancanti: ${mancanti.join(", ")} (vedi .env.local.example)`);
  }
  return { url, serviceRoleKey };
}

/** Segreto che il programmatore di orari presenta a `/api/mestieri/*`. */
export function segretoMestieri(): string {
  const segreto = process.env.CRON_SECRET;
  if (!segreto) {
    throw new Error("Variabili d'ambiente mancanti: CRON_SECRET (vedi .env.local.example)");
  }
  return segreto;
}
