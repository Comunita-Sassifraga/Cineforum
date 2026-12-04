import { cercaLocandinaAction, decidiAction } from "@/app/amministrazione/actions";
import { bottoneDistruttivo, bottonePrimario, bottoneSecondario } from "@/components/controlli";
import type { PropostaInAttesa } from "@/lib/db/amministrazione";
import type { FilmPubblico } from "@/lib/db/calendario";
import { riempi, type Messaggi } from "@/lib/i18n";

function Decisione({ filmId, decisione, etichetta, primario }: { filmId: string; decisione: string; etichetta: string; primario?: boolean }) {
  return (
    <form action={decidiAction}>
      <input type="hidden" name="filmId" value={filmId} />
      <input type="hidden" name="decisione" value={decisione} />
      <button type="submit" className={primario ? bottonePrimario : bottoneDistruttivo}>{etichetta}</button>
    </form>
  );
}

/** Proposte in attesa (approva / rifiuta) e film in gara (ritira). */
export function AdminProposte({ attesa, approvati, t }: { attesa: PropostaInAttesa[]; approvati: FilmPubblico[]; t: Messaggi }) {
  const a = t.amministrazione;
  return (
    <>
      <section className="flex flex-col gap-4">
        <h2 className="text-titolo-sezione font-grassetto">{a.proposteAttesa}</h2>
        {attesa.length === 0 ? <p>{a.nessunaProposta}</p> : null}
        <ul>
          {attesa.map((p) => (
            <li key={p.id} className="flex flex-col gap-2 border-b border-linea py-4">
              <h3 className="font-grassetto">{p.titolo}</h3>
              <p className="text-nota text-testo-secondario">
                {riempi(t.serata.meta, { paese: p.paese, anno: p.anno })} · {t.categorie[p.categoria as keyof typeof t.categorie]}
              </p>
              <p>{p.motivazione}</p>
              {p.link ? <p><a href={p.link} rel="noopener noreferrer">{t.serata.scheda}</a></p> : null}
              <div className="flex flex-wrap gap-2">
                <Decisione filmId={p.id} decisione="approva" etichetta={a.approva} primario />
                <Decisione filmId={p.id} decisione="rifiuta" etichetta={a.rifiuta} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-titolo-sezione font-grassetto">{a.filmApprovati}</h2>
        <ul>
          {approvati.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-linea py-2">
              <span>{f.titolo}</span>
              <div className="flex flex-wrap gap-2">
                <form action={cercaLocandinaAction}>
                  <input type="hidden" name="filmId" value={f.id} />
                  <button type="submit" className={bottoneSecondario}>
                    {f.haLocandina ? a.aggiornaLocandina : a.cercaLocandina}
                  </button>
                </form>
                <Decisione filmId={f.id} decisione="ritira" etichetta={a.ritira} />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
