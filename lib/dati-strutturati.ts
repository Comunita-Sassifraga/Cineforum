/**
 * Dati strutturati (schema.org, JSON-LD): dicono a motori di ricerca e
 * assistenti che una serata è una proiezione, quando, dove e di quale film.
 * Solo ciò che la pagina già mostra a tutti; mai il nome di chi ha proposto.
 */

import { SEDE_COORDINATE, SEDE_NOME, SEDE_PAESE } from "@/config/cineforum";
import { ORA_INIZIO_SERATA, URL_APP, URL_SITO } from "@/config/limits";
import { finestraCodice } from "@/lib/calendario";
import type { FilmPubblico, SerataPubblica } from "@/lib/db/calendario";
import type { Messaggi } from "@/lib/i18n";

const SCHEMA = "https://schema.org";
const ORGANIZZATORE = { "@type": "Organization", name: "Comunità Sassifraga APS", url: URL_SITO };

export function datiSito(t: Messaggi) {
  return {
    "@context": SCHEMA,
    "@type": "WebSite",
    name: t.app.nome,
    description: t.app.descrizione,
    url: `${URL_APP}/`,
    publisher: ORGANIZZATORE,
  };
}

/** Null finché la serata non ha un film: senza, non c'è una proiezione da dichiarare. */
export function datiSerata(t: Messaggi, serata: SerataPubblica, film: FilmPubblico | null) {
  if (!film) return null;
  const [latitude, longitude] = SEDE_COORDINATE.split(",").map(Number);
  const luogo = serata.luogo ?? SEDE_NOME;
  return {
    "@context": SCHEMA,
    "@type": "ScreeningEvent",
    name: `${film.titolo} · ${t.app.nome}`,
    url: `${URL_APP}/serata/${serata.id}`,
    startDate: finestraCodice(serata.data, serata.oraInizio ?? ORA_INIZIO_SERATA).da.toISOString(),
    eventAttendanceMode: `${SCHEMA}/OfflineEventAttendanceMode`,
    location: {
      "@type": "Place",
      name: luogo,
      address: { "@type": "PostalAddress", addressLocality: SEDE_PAESE, addressCountry: "IT" },
      // Le coordinate sono quelle della sede: altrove sarebbero sbagliate.
      ...(luogo === SEDE_NOME ? { geo: { "@type": "GeoCoordinates", latitude, longitude } } : {}),
    },
    organizer: ORGANIZZATORE,
    ...(film.haLocandina ? { image: `${URL_APP}/locandina/${film.id}` } : {}),
    ...(film.motivazione ? { description: film.motivazione } : {}),
    workPresented: { "@type": "Movie", name: film.titolo, dateCreated: String(film.anno) },
  };
}

/** Testo sicuro da mettere dentro <script>: un titolo non può chiudere il tag. */
export function inScript(dati: unknown): string {
  return JSON.stringify(dati).replace(/</g, "\\u003c");
}
