/**
 * Anteprima di condivisione (Open Graph): titolo, descrizione e immagine che
 * WhatsApp, Telegram e simili mostrano quando qualcuno incolla un link. Funzioni
 * pure: le pagine passano i testi già nella lingua di chi legge.
 */

import type { Metadata } from "next";
import { URL_APP } from "@/config/limits";
import { formattaData } from "@/lib/dates";
import { metaFilm } from "@/lib/film-meta";
import { messaggi, riempi, type Lingua, type Messaggi } from "@/lib/i18n";

/** Immagine di partenza, in public/ (1200×630, sotto 300 KB: WhatsApp scarta le più pesanti). */
const IMMAGINE_PREDEFINITA = { url: "/og-immagine.png", width: 1200, height: 630 };

const LOCALE_OG: Record<Lingua, string> = { it: "it_IT", fr: "fr_FR", en: "en_GB", es: "es_ES" };

export function metadatiCondivisione(parametri: {
  lingua: Lingua;
  titolo: string;
  descrizione: string;
  /** Percorso di un'immagine propria della pagina (la locandina del film). */
  immagine?: string;
  /** Indirizzo proprio della pagina, senza parametri (`?esito=…`): quello da tenere nei motori di ricerca. */
  percorso?: string;
}): Metadata {
  const t = messaggi(parametri.lingua);
  const alt = t.app.immagineCondivisione;
  const immagine = parametri.immagine ? { url: parametri.immagine, alt } : { ...IMMAGINE_PREDEFINITA, alt };
  return {
    metadataBase: new URL(URL_APP),
    title: parametri.titolo,
    description: parametri.descrizione,
    ...(parametri.percorso ? { alternates: { canonical: parametri.percorso } } : {}),
    openGraph: {
      type: "website",
      siteName: t.app.nome,
      locale: LOCALE_OG[parametri.lingua],
      title: parametri.titolo,
      description: parametri.descrizione,
      images: [immagine],
    },
    twitter: { card: "summary_large_image", title: parametri.titolo, description: parametri.descrizione, images: [immagine.url] },
  };
}

/** Titolo della pagina, con il nome del sito. Le pagine personali non vanno nei motori di ricerca. */
export function metadatiPagina(
  lingua: Lingua,
  titolo: string,
  opzioni: { percorso: string; descrizione?: string } | { privata: true },
): Metadata {
  const t = messaggi(lingua);
  const base = metadatiCondivisione({
    lingua,
    titolo: `${titolo} · ${t.app.nome}`,
    descrizione: "percorso" in opzioni ? (opzioni.descrizione ?? t.app.descrizione) : t.app.descrizione,
    percorso: "percorso" in opzioni ? opzioni.percorso : undefined,
  });
  return "privata" in opzioni ? { ...base, robots: { index: false } } : base;
}

/** «mercoledì 20 gennaio · alle 21:00 · Teatro … — Italia, 2005 · Montagna»: le parti che mancano si saltano. */
export function descrizioneSerata(
  t: Messaggi,
  lingua: Lingua,
  serata: { data: string; oraInizio: string | null; luogo: string | null },
  film: { paese: string | null; anno: number; categoria: string | null } | null,
): string {
  const quando = [
    formattaData(serata.data, lingua),
    serata.oraInizio ? riempi(t.calendario.alleOre, { ora: serata.oraInizio }) : null,
    serata.luogo,
  ]
    .filter(Boolean)
    .join(" · ");
  return film ? `${quando} — ${metaFilm(t, film)}` : quando;
}
