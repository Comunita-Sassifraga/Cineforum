import { codiceAction } from "@/app/serata/[id]/actions";
import { bottonePrimario, campo, notaControllo } from "@/components/controlli";
import { BottoneInvio } from "@/components/InAttesa";
import type { Messaggi } from "@/lib/i18n";

export function FormCodice({ serataId, t }: { serataId: string; t: Messaggi }) {
  return (
    <form action={codiceAction} className="flex flex-col gap-2">
      <input type="hidden" name="serataId" value={serataId} />
      <label htmlFor="codice" className={notaControllo}>{t.presenza.spiegazione}</label>
      <input
        id="codice"
        name="codice"
        required
        autoComplete="off"
        autoCapitalize="characters"
        maxLength={12}
        aria-label={t.presenza.etichettaCodice}
        className={`${campo} uppercase`}
      />
      <BottoneInvio className={bottonePrimario}>{t.presenza.pulsante}</BottoneInvio>
    </form>
  );
}
