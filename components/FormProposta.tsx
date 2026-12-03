"use client";

import { useActionState } from "react";
import { proponiAction, type StatoProposta } from "@/app/proponi/actions";
import { bottonePrimario, campo, notaControllo } from "@/components/controlli";
import { ANNO_MAX, ANNO_MIN, CATEGORIE } from "@/lib/film-validazione";
import { riempi, type Messaggi } from "@/lib/i18n";

/** Modulo di proposta: un errore mostra il campo sbagliato e conserva il testo scritto. */
export function FormProposta({ t }: { t: Messaggi }) {
  const [stato, azione, inCorso] = useActionState<StatoProposta, FormData>(proponiAction, {});
  const v = stato.valori;
  const errore = (campoNome: keyof Messaggi["proponi"]["errori"]) =>
    stato.errori?.[campoNome] ? (
      <p role="alert" className="text-nota text-errore">
        {riempi(t.proponi.errori[campoNome], { min: ANNO_MIN, max: ANNO_MAX })}
      </p>
    ) : null;

  return (
    <form action={azione} className="flex flex-col gap-4">
      {stato.esito && stato.esito !== "non_valido" ? (
        <p role="alert" className="border border-linea bg-superficie p-4 font-grassetto text-errore">{t.esiti[stato.esito]}</p>
      ) : null}
      {stato.esito === "non_valido" ? (
        <p role="alert" className="border border-linea bg-superficie p-4 font-grassetto text-errore">{t.esiti.non_valido}</p>
      ) : null}

      <div className="flex flex-col gap-2">
        <label htmlFor="titolo" className={notaControllo}>{t.proponi.campoTitolo}</label>
        <input id="titolo" name="titolo" required maxLength={120} defaultValue={v?.titolo} className={campo} />
        {errore("titolo")}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="anno" className={notaControllo}>{t.proponi.campoAnno}</label>
        <input id="anno" name="anno" required inputMode="numeric" defaultValue={v?.anno} className={campo} />
        {errore("anno")}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="paese" className={notaControllo}>{t.proponi.campoPaese}</label>
        <input id="paese" name="paese" required maxLength={80} defaultValue={v?.paese} className={campo} />
        {errore("paese")}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="categoria" className={notaControllo}>{t.proponi.campoCategoria}</label>
        <select id="categoria" name="categoria" required defaultValue={v?.categoria ?? ""} className={campo}>
          <option value="" disabled />
          {CATEGORIE.map((c) => (
            <option key={c} value={c}>{t.categorie[c]}</option>
          ))}
        </select>
        {errore("categoria")}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="motivazione" className={notaControllo}>{t.proponi.campoMotivazione}</label>
        <textarea id="motivazione" name="motivazione" required maxLength={500} rows={4} defaultValue={v?.motivazione} className={campo} />
        {errore("motivazione")}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="link" className={notaControllo}>{t.proponi.campoLink}</label>
        <input id="link" name="link" type="url" inputMode="url" defaultValue={v?.link} className={campo} />
        {errore("link")}
      </div>
      <label className="flex min-h-tocco items-center gap-2">
        <input type="checkbox" name="mostraNome" defaultChecked={v?.mostraNome} />
        {t.proponi.campoMostraNome}
      </label>
      <button type="submit" disabled={inCorso} className={bottonePrimario}>{t.proponi.invia}</button>
    </form>
  );
}
