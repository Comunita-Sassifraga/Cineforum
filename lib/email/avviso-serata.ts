/** Testo (semplice, senza immagini) dell'avviso di una serata, nella lingua di chi lo riceve. */

import { SEDE_NOME } from "@/config/cineforum";
import { ORA_INIZIO_SERATA, URL_APP } from "@/config/limits";
import { formattaData } from "@/lib/dates";
import { messaggi, riempi, type Lingua } from "@/lib/i18n";
import { urlMappa } from "@/lib/mappa";
import type { SerataAvviso } from "@/lib/avvisi";

export function testoAvvisoSerata(lingua: Lingua, serata: SerataAvviso & { film: NonNullable<SerataAvviso["film"]> }): {
  oggetto: string;
  testo: string;
} {
  const t = messaggi(lingua);
  const a = t.avviso;
  const { film } = serata;
  const ora = serata.oraInizio ? serata.oraInizio.slice(0, 5) : ORA_INIZIO_SERATA;
  const luogo = serata.luogo ?? SEDE_NOME;
  const categoria = film.categoria ? t.categorie[film.categoria as keyof typeof t.categorie] : undefined;
  const dettagli = [film.paese, categoria].filter(Boolean).join(" · ");

  const righe = [
    a.saluto,
    "",
    riempi(a.intro, { data: formattaData(serata.data, lingua), ora }),
    "",
    `${film.titolo} (${film.anno})`,
    ...(dettagli ? [dettagli] : []),
    ...(film.regista ? [riempi(a.regia, { regista: film.regista })] : []),
    ...(film.motivazione ? ["", film.motivazione] : []),
    "",
    riempi(a.dove, { luogo }),
    riempi(a.mappa, { url: urlMappa(luogo) }),
    ...(serata.aCuraDi ? [riempi(a.aCuraDi, { chi: serata.aCuraDi })] : []),
    "",
    a.deciso,
    `${URL_APP}/serata/${serata.id}`,
    "",
    a.disiscrizione,
    `${URL_APP}/impostazioni`,
    "",
    a.firma,
  ];
  return { oggetto: riempi(a.oggetto, { titolo: film.titolo, ora }), testo: righe.join("\n") };
}

/** «Stanotte chiude il voto»: per chi non ha ancora votato la serata. `film` è quello in testa, se c'è. */
export function testoPromemoriaVoto(lingua: Lingua, serata: SerataAvviso): { oggetto: string; testo: string } {
  const t = messaggi(lingua);
  const p = t.promemoria;
  const data = formattaData(serata.data, lingua);
  const ora = serata.oraInizio ? serata.oraInizio.slice(0, 5) : ORA_INIZIO_SERATA;
  const righe = [
    t.avviso.saluto,
    "",
    riempi(p.intro, { data, ora }),
    ...(serata.film ? [riempi(p.inTesta, { titolo: serata.film.titolo, anno: serata.film.anno })] : []),
    "",
    p.vota,
    `${URL_APP}/serata/${serata.id}`,
    "",
    t.avviso.disiscrizione,
    `${URL_APP}/impostazioni`,
    "",
    t.avviso.firma,
  ];
  return { oggetto: riempi(p.oggetto, { data }), testo: righe.join("\n") };
}
