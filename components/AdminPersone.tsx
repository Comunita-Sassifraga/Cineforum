import { rimuoviPersonaAction } from "@/app/amministrazione/actions";
import { bottoneDistruttivo } from "@/components/controlli";
import { BottoneInvio } from "@/components/InAttesa";
import type { Persona } from "@/lib/db/amministrazione";
import { riempi, type Messaggi } from "@/lib/i18n";

/** Le persone iscritte, senza indirizzi email: nome pubblico oppure un codice breve. */
export function AdminPersone({ persone, t }: { persone: Persona[]; t: Messaggi }) {
  const a = t.amministrazione;
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-titolo-sezione font-grassetto">{a.persone}</h2>
      {persone.length === 0 ? <p>{a.nessunaPersona}</p> : null}
      <ul>
        {persone.map((p) => (
          <li key={p.id} className="border-b border-linea py-2">
            <form action={rimuoviPersonaAction} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="utenteId" value={p.id} />
              <span className="font-grassetto">
                {p.nome_pubblico ?? riempi(a.personaSenzaNome, { id: p.id.slice(0, 8) })}
              </span>
              <label className="flex min-h-tocco items-center gap-2 text-nota">
                <input type="checkbox" name="conferma" />
                {a.confermaRimozione}
              </label>
              <BottoneInvio className={bottoneDistruttivo}>{a.rimuovi}</BottoneInvio>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
