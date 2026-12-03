import { richiediAccesso } from "@/app/accedi/actions";
import { bottonePrimario, campo, notaControllo } from "@/components/controlli";
import { VALIDITA_LINK_MINUTI } from "@/config/limits";
import { riempi } from "@/lib/i18n";
import { contestoPagina, primo, type ParametriRicerca } from "@/lib/pagina";
import { percorsoInterno } from "@/lib/rete";

export const dynamic = "force-dynamic";

export default async function Accedi({ searchParams }: { searchParams: ParametriRicerca }) {
  const { t } = await contestoPagina();
  const parametri = await searchParams;
  const esito = primo(parametri.esito);
  const dopo = percorsoInterno(primo(parametri.dopo));
  const messaggio =
    esito === "inviato" ? riempi(t.accesso.inviato, { minuti: VALIDITA_LINK_MINUTI })
    : esito === "emailNonValida" ? t.accesso.emailNonValida
    : esito === "linkNonValido" ? t.accesso.linkNonValido
    : esito === "errore" ? t.accesso.errore
    : null;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-titolo-pagina font-grassetto">{t.accesso.titolo}</h1>
      <p>{t.accesso.spiegazione}</p>
      {messaggio ? (
        <p role={esito === "inviato" ? "status" : "alert"} className={`border border-linea bg-superficie p-4 font-grassetto ${esito === "inviato" ? "text-verde-testo" : "text-errore"}`}>
          {messaggio}
        </p>
      ) : null}
      <form action={richiediAccesso} className="flex flex-col gap-2">
        <input type="hidden" name="dopo" value={dopo} />
        <label htmlFor="email" className={notaControllo}>{t.accesso.etichettaEmail}</label>
        <input id="email" name="email" type="email" required autoComplete="email" inputMode="email" className={campo} />
        <button type="submit" className={bottonePrimario}>{t.accesso.pulsante}</button>
      </form>
    </div>
  );
}
