/** La lingua della richiesta in corso, per Server Components e azioni. */

import { cookies, headers } from "next/headers";
import { COOKIE_LINGUA } from "@/config/cineforum";
import { sceglieLingua, type Lingua } from "@/lib/i18n";

export async function linguaCorrente(): Promise<Lingua> {
  const [negozio, intestazioni] = await Promise.all([cookies(), headers()]);
  return sceglieLingua(intestazioni.get("accept-language"), negozio.get(COOKIE_LINGUA)?.value);
}
