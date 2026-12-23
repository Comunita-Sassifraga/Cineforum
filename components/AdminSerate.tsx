import { apriAlVotoAction, impostaSerataAction, mostraCodiceAction } from "@/app/amministrazione/actions";
import { bottonePrimario, bottoneSecondario, campo, notaControllo } from "@/components/controlli";
import { BottoneInvio } from "@/components/InAttesa";
import type { SerataPubblica } from "@/lib/db/calendario";
import { formattaData } from "@/lib/dates";
import { riempi, type Lingua, type Messaggi } from "@/lib/i18n";

export type SerataAdmin = SerataPubblica & { voti: number };

/** Le serate: orario, luogo, apri al voto e codice di presenza (in grande, da mostrare in sala). */
export function AdminSerate({
  serate, t, lingua, codice,
}: {
  serate: SerataAdmin[];
  t: Messaggi;
  lingua: Lingua;
  /** Il codice appena richiesto, con la serata a cui appartiene. */
  codice: { serataId: string; valore: string } | null;
}) {
  const a = t.amministrazione;
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-titolo-sezione font-grassetto">{a.serate}</h2>
      <ul>
        {serate.map((s) => (
          <li key={s.id} className="flex flex-col gap-4 border-b border-linea py-4">
            <h3 className="font-grassetto">{formattaData(s.data, lingua)}</h3>
            <p className="text-nota text-testo-secondario">
              {riempi(a.votiTotali, { n: s.voti })}
              {s.votabile ? ` · ${a.giaVotabile}` : ""}
            </p>

            <form action={impostaSerataAction} className="flex flex-col gap-2">
              <input type="hidden" name="serataId" value={s.id} />
              <label htmlFor={`ora-${s.id}`} className={notaControllo}>{a.oraInizio}</label>
              <input id={`ora-${s.id}`} name="ora" defaultValue={s.oraInizio ?? ""} inputMode="numeric" className={campo} />
              <label htmlFor={`luogo-${s.id}`} className={notaControllo}>{a.luogo}</label>
              <input id={`luogo-${s.id}`} name="luogo" defaultValue={s.luogo ?? ""} maxLength={100} className={campo} />
              <BottoneInvio className={bottoneSecondario}>{a.salva}</BottoneInvio>
            </form>

            <div className="flex flex-wrap gap-2">
              {!s.votabile ? (
                <form action={apriAlVotoAction}>
                  <input type="hidden" name="serataId" value={s.id} />
                  <BottoneInvio className={bottonePrimario}>{a.apriAlVoto}</BottoneInvio>
                </form>
              ) : null}
              <form action={mostraCodiceAction}>
                <input type="hidden" name="serataId" value={s.id} />
                <BottoneInvio className={bottoneSecondario}>{a.mostraCodice}</BottoneInvio>
              </form>
            </div>

            {codice?.serataId === s.id ? (
              <div className="flex flex-col gap-2 border border-linea bg-superficie p-4">
                <p className="text-nota text-testo-secondario">{a.codiceTitolo}</p>
                <p className="text-titolo-pagina-grande font-grassetto" aria-live="polite">{codice.valore}</p>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
