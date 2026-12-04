"use client";

import { useActionState } from "react";
import { proponiAction, type StatoProposta } from "@/app/proponi/actions";
import { bottonePrimario, bottoneSecondario, campo, notaControllo } from "@/components/controlli";
import { ANNO_MAX, ANNO_MIN } from "@/lib/film-validazione";
import { riempi, type Messaggi } from "@/lib/i18n";

/**
 * Proporre un film: si scrive il titolo, si sceglie il film giusto tra quelli
 * trovati e il resto (anno, paese, trama, locandina) arriva da TMDB.
 * Se TMDB non lo trova si scrivono titolo e anno a mano.
 */
export function FormProposta({ t }: { t: Messaggi }) {
  const [stato, azione, inCorso] = useActionState<StatoProposta, FormData>(proponiAction, {});
  const p = t.proponi;
  const errore = (nome: "titolo" | "anno") =>
    stato.errori?.[nome] ? (
      <p role="alert" className="text-nota text-errore">{riempi(p.errori[nome], { min: ANNO_MIN, max: ANNO_MAX })}</p>
    ) : null;
  const aMano = stato.fase === "a_mano";
  const scelta = stato.fase === "scelta" && stato.risultati;

  return (
    <form action={azione} className="flex flex-col gap-4">
      {stato.esito ? (
        <p role="alert" className="border border-linea bg-superficie p-4 font-grassetto text-errore">{t.esiti[stato.esito]}</p>
      ) : null}

      <div className="flex flex-col gap-2">
        <label htmlFor="titolo" className={notaControllo}>{p.campoTitolo}</label>
        <input id="titolo" name="titolo" required maxLength={120} defaultValue={stato.titolo} className={campo} />
        {errore("titolo")}
      </div>

      {aMano || !scelta ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="anno" className={notaControllo}>{aMano ? p.campoAnno : p.campoAnnoFacoltativo}</label>
          <input
            id="anno" name="anno" inputMode="numeric" required={aMano} defaultValue={stato.anno} className={campo}
          />
          {errore("anno")}
        </div>
      ) : (
        <input type="hidden" name="anno" value={stato.anno ?? ""} />
      )}

      {aMano ? <p className="text-testo-secondario">{p.nonTrovato}</p> : null}

      {scelta ? (
        <section className="flex flex-col gap-2" aria-labelledby="scelta-titolo">
          <h2 id="scelta-titolo" className="font-grassetto">{p.qualeFilm}</h2>
          <ul className="flex flex-col gap-2">
            {stato.risultati!.map((r) => (
              <li key={r.id}>
                <button type="submit" name="mossa" value={`scegli:${r.id}`} disabled={inCorso} className={`${bottoneSecondario} w-full justify-start text-left`}>
                  <span className="flex flex-col">
                    <span>{r.titolo}{r.anno ? ` (${r.anno})` : ""}</span>
                    {r.titoloOriginale !== r.titolo ? (
                      <span className="text-nota font-normal text-testo-secondario">{r.titoloOriginale}</span>
                    ) : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button type="submit" name="mossa" value="a_mano" disabled={inCorso} className={bottoneSecondario}>{p.nessunoDiQuesti}</button>
        </section>
      ) : null}

      <label className="flex min-h-tocco items-center gap-2">
        <input type="checkbox" name="mostraNome" defaultChecked={stato.mostraNome} />
        {p.campoMostraNome}
      </label>

      {!scelta ? (
        <button type="submit" name="mossa" value={aMano ? "manuale" : "cerca"} disabled={inCorso} className={bottonePrimario}>
          {aMano ? p.invia : p.cerca}
        </button>
      ) : null}
    </form>
  );
}
