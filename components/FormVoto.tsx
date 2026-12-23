import { valutaAction } from "@/app/serata/[id]/actions";
import { bottonePrimario, campo, notaControllo } from "@/components/controlli";
import { BottoneInvio } from "@/components/InAttesa";
import { GIORNI_MODIFICA_VALUTAZIONE, VOTO_MAX, VOTO_MIN } from "@/config/cineforum";
import { riempi, type Messaggi } from "@/lib/i18n";

export function FormVoto({ serataId, votoAttuale, t }: { serataId: string; votoAttuale: number | null; t: Messaggi }) {
  const voti = Array.from({ length: VOTO_MAX - VOTO_MIN + 1 }, (_, i) => VOTO_MIN + i);
  return (
    <form action={valutaAction} className="flex flex-col gap-2">
      <input type="hidden" name="serataId" value={serataId} />
      <h3 className="text-titolo-sezione font-grassetto">{t.presenza.valutaTitolo}</h3>
      <label htmlFor="voto" className={notaControllo}>
        {riempi(t.presenza.valutaSpiegazione, { giorni: GIORNI_MODIFICA_VALUTAZIONE })}
      </label>
      {votoAttuale !== null ? (
        <p className="font-grassetto text-verde-testo">{riempi(t.presenza.tuoVoto, { voto: votoAttuale })}</p>
      ) : null}
      <select id="voto" name="voto" required defaultValue={votoAttuale ?? ""} className={campo} aria-label={t.presenza.etichettaVoto}>
        <option value="" disabled />
        {voti.map((v) => (
          <option key={v} value={v}>{v}</option>
        ))}
      </select>
      <BottoneInvio className={bottonePrimario}>{t.presenza.pulsanteVoto}</BottoneInvio>
    </form>
  );
}
