import { SEDE_COORDINATE, SEDE_NOME, SEDE_PAESE } from "@/config/cineforum";

/**
 * Collegamento a Google Maps. La sede ufficiale apre il pin sulle sue
 * coordinate; ogni altro luogo si cerca per nome (con il paese, se il nome non lo contiene).
 */
export function urlMappa(luogo: string): string {
  const testo = luogo.trim();
  const query = testo === SEDE_NOME ? SEDE_COORDINATE : testo.toLowerCase().includes(SEDE_PAESE.toLowerCase()) ? testo : `${testo}, ${SEDE_PAESE}`;
  const url = new URL("https://www.google.com/maps/search/");
  url.searchParams.set("api", "1");
  url.searchParams.set("query", query);
  return url.toString();
}
