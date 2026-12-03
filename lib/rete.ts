/** Indirizzo di rete di chi chiama, come lo vede il server. Mai scritto in un log. */

export function reteDa(intestazioni: Headers): string {
  const cloudflare = intestazioni.get("cf-connecting-ip");
  if (cloudflare) return cloudflare.trim();
  const inoltrato = intestazioni.get("x-forwarded-for")?.split(",")[0]?.trim();
  return inoltrato || "sconosciuta";
}

/** Un percorso interno sicuro dove tornare dopo l'accesso; altrimenti la pagina iniziale. */
export function percorsoInterno(valore: string | null | undefined): string {
  if (!valore || !valore.startsWith("/") || valore.startsWith("//") || valore.includes("\\")) return "/";
  return valore;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const eUuid = (valore: unknown): valore is string => typeof valore === "string" && UUID.test(valore);
