"use server";

import { redirect } from "next/navigation";
import { clientServer } from "@/lib/db/server";
import { proponiFilm } from "@/lib/db/film";
import { scaricaLocandinaFilm } from "@/lib/db/locandine";
import { ANNO_MAX, ANNO_MIN, validaProposta } from "@/lib/film-validazione";
import { cercaFilmTmdb, dettagliFilmTmdb, type RisultatoTmdb } from "@/lib/locandine/tmdb";
import { utenteAttuale } from "@/lib/auth/sessione";
import { registraErrore } from "@/lib/registro";

/**
 * Il modulo ha tre momenti, tutti nello stesso <form>:
 *  - "cerca": scrivi il titolo (e, se vuoi, l'anno) e si cerca su TMDB;
 *  - "scelta": tra i risultati scegli il film giusto; anno, paese, trama e
 *    locandina arrivano da TMDB, mai da ciò che scrive il browser;
 *  - "a_mano": se TMDB non c'è o non lo trova, si scrivono titolo e anno.
 */
export type StatoProposta = {
  fase?: "scelta" | "a_mano";
  esito?: "non_valido" | "limite" | "non_autorizzato" | "gia_proposto" | "errore";
  errori?: Record<string, string>;
  titolo?: string;
  anno?: string;
  mostraNome?: boolean;
  risultati?: RisultatoTmdb[];
};

const chiaveTmdb = () => process.env.TMDB_API_KEY;

export async function proponiAction(_precedente: StatoProposta, formData: FormData): Promise<StatoProposta> {
  const testo = (nome: string) => String(formData.get(nome) ?? "").trim();
  const base = { titolo: testo("titolo"), anno: testo("anno"), mostraNome: formData.get("mostraNome") === "on" };
  const mossa = testo("mossa");

  if (!(await utenteAttuale())) return { ...base, esito: "non_autorizzato" };

  if (mossa === "cerca") {
    if (base.titolo === "") return { ...base, esito: "non_valido", errori: { titolo: "titolo" } };
    const anno = base.anno === "" ? undefined : Number(base.anno);
    if (anno !== undefined && (!Number.isInteger(anno) || anno < ANNO_MIN || anno > ANNO_MAX)) {
      return { ...base, esito: "non_valido", errori: { anno: "anno" } };
    }
    const risultati = await cercaFilmTmdb({ query: base.titolo, anno, chiave: chiaveTmdb() });
    return risultati.length > 0 ? { ...base, fase: "scelta", risultati } : { ...base, fase: "a_mano" };
  }

  if (mossa === "a_mano") return { ...base, fase: "a_mano" };

  let proposta;
  if (mossa.startsWith("scegli:")) {
    const scheda = await dettagliFilmTmdb({ id: Number(mossa.slice("scegli:".length)), chiave: chiaveTmdb() });
    if (!scheda) return { ...base, fase: "a_mano", esito: "errore" };
    proposta = validaProposta({
      titolo: scheda.titolo, anno: scheda.anno, paese: scheda.paese, trama: scheda.trama,
      tmdbId: scheda.id, mostraNome: base.mostraNome,
    });
  } else if (mossa === "manuale") {
    proposta = validaProposta({
      titolo: base.titolo, anno: base.anno === "" ? NaN : Number(base.anno), mostraNome: base.mostraNome,
    });
  } else {
    return { ...base, esito: "errore" };
  }
  if (!proposta.ok) return { ...base, fase: "a_mano", esito: "non_valido", errori: proposta.errori };

  let esito: StatoProposta["esito"];
  try {
    const r = await proponiFilm(await clientServer(), proposta.valore);
    if (r.ok) {
      // Locandina al meglio possibile: se TMDB non risponde, la proposta vale lo stesso.
      if (proposta.valore.tmdbId) await scaricaLocandinaFilm(r.filmId);
      redirect("/proponi?esito=propostaOk");
    }
    esito = r.motivo;
  } catch (errore) {
    // redirect() lancia di proposito: va lasciato passare.
    if ((errore as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) throw errore;
    registraErrore("proponi", errore);
    esito = "errore";
  }
  return { ...base, fase: mossa === "manuale" ? "a_mano" : undefined, esito };
}
