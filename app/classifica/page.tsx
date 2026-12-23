import type { Metadata } from "next";
import { metadatiPagina } from "@/lib/anteprima";
import { linguaCorrente } from "@/lib/lingua-corrente";
import { MIN_VOTI_CLASSIFICA } from "@/config/cineforum";
import { leggiClassifica } from "@/lib/db/classifica";
import { messaggi, riempi } from "@/lib/i18n";
import { contestoPagina } from "@/lib/pagina";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const lingua = await linguaCorrente();
  const t = messaggi(lingua);
  return metadatiPagina(lingua, t.classifica.titolo, { percorso: "/classifica", descrizione: t.classifica.introduzione });
}

/** La classifica generale: si vede senza account. */
export default async function Classifica() {
  const { t } = await contestoPagina();
  const righe = await leggiClassifica();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-titolo-pagina font-grassetto">{t.classifica.titolo}</h1>
      <p>{t.classifica.introduzione}</p>
      {righe.length === 0 ? (
        <p>{t.classifica.vuota}</p>
      ) : (
        <ol className="flex flex-col">
          {righe.map((r) => (
            <li key={r.filmId} className="flex flex-col gap-1 border-b border-linea py-4">
              <span className="text-titolo-sezione font-grassetto">
                {r.posizione !== null ? `${r.posizione}. ` : ""}
                {r.titolo}
              </span>
              <span className="text-nota text-testo-secondario">
                {riempi(t.classifica.media, { media: r.media.toFixed(1) })} · {riempi(t.classifica.valutazioni, { n: r.valutazioni })}
              </span>
              {r.pochiVoti ? (
                <span className="text-avviso">{riempi(t.classifica.pochiVoti, { min: MIN_VOTI_CLASSIFICA })}</span>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
