"use server";

import { redirect } from "next/navigation";
import { clientServer } from "@/lib/db/server";
import { proponiFilm } from "@/lib/db/film";
import { CATEGORIE, validaProposta, type Categoria } from "@/lib/film-validazione";
import { utenteAttuale } from "@/lib/auth/sessione";

export type StatoProposta = {
  esito?: "non_valido" | "limite" | "non_autorizzato" | "errore";
  errori?: Record<string, string>;
  valori?: { titolo: string; anno: string; paese: string; motivazione: string; categoria: string; link: string; mostraNome: boolean };
};

/** Mantiene ciò che la persona ha scritto, così un errore non fa perdere il testo. */
export async function proponiAction(_precedente: StatoProposta, formData: FormData): Promise<StatoProposta> {
  const testo = (nome: string) => String(formData.get(nome) ?? "");
  const valori = {
    titolo: testo("titolo"), anno: testo("anno"), paese: testo("paese"), motivazione: testo("motivazione"),
    categoria: testo("categoria"), link: testo("link"), mostraNome: formData.get("mostraNome") === "on",
  };

  if (!(await utenteAttuale())) return { esito: "non_autorizzato", valori };

  const categoria = (CATEGORIE as readonly string[]).includes(valori.categoria) ? (valori.categoria as Categoria) : undefined;
  const controllo = validaProposta({
    titolo: valori.titolo,
    anno: valori.anno.trim() === "" ? NaN : Number(valori.anno),
    paese: valori.paese,
    motivazione: valori.motivazione,
    categoria: categoria as Categoria,
    link: valori.link,
    mostraNome: valori.mostraNome,
  });
  if (!controllo.ok) return { esito: "non_valido", errori: controllo.errori, valori };

  let esito: StatoProposta["esito"];
  try {
    const r = await proponiFilm(await clientServer(), controllo.valore);
    if (r.ok) redirect("/proponi?esito=propostaOk");
    esito = r.motivo;
  } catch (errore) {
    // redirect() lancia di proposito: va lasciato passare.
    if (errore instanceof Error && errore.message === "NEXT_REDIRECT") throw errore;
    if ((errore as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) throw errore;
    esito = "errore";
  }
  return { esito, valori };
}
