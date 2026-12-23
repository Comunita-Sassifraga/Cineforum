import type { Metadata } from "next";
import { metadatiPagina } from "@/lib/anteprima";
import { linguaCorrente } from "@/lib/lingua-corrente";
import Link from "next/link";
import { Esito } from "@/components/Esito";
import { FormProposta } from "@/components/FormProposta";
import { MAX_PROPOSTE_PER_PERSONA } from "@/config/cineforum";
import { mieProposte } from "@/lib/db/personale";
import { clientServer } from "@/lib/db/server";
import { messaggi, riempi } from "@/lib/i18n";
import { contestoPagina, primo, type ParametriRicerca } from "@/lib/pagina";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const lingua = await linguaCorrente();
  const t = messaggi(lingua);
  return metadatiPagina(lingua, t.proponi.titolo, { percorso: "/proponi", descrizione: t.proponi.spiegazione });
}

export default async function Proponi({ searchParams }: { searchParams: ParametriRicerca }) {
  const { t, utente } = await contestoPagina();
  const esito = primo((await searchParams).esito);

  if (!utente) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-titolo-pagina font-grassetto">{t.proponi.titolo}</h1>
        <p>{t.proponi.accediPrima}</p>
        <p><Link href={`/accedi?dopo=${encodeURIComponent("/proponi")}`}>{t.intestazione.accedi}</Link></p>
      </div>
    );
  }

  const mie = await mieProposte(await clientServer());
  const rimaste = Math.max(0, MAX_PROPOSTE_PER_PERSONA - mie.length);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-titolo-pagina font-grassetto">{t.proponi.titolo}</h1>
      <p>{t.proponi.spiegazione}</p>
      <Esito codice={esito} t={t} />
      <p className="font-grassetto">{rimaste > 0 ? riempi(t.proponi.rimaste, { n: rimaste }) : t.proponi.finite}</p>
      {rimaste > 0 ? <FormProposta t={t} /> : null}
      {mie.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-titolo-sezione font-grassetto">{t.proponi.mieProposte}</h2>
          <ul>
            {mie.map((p, i) => (
              <li key={i} className="border-b border-linea py-2">
                {p.titolo} · <span className="text-testo-secondario">{t.proponi.stati[p.stato]}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
