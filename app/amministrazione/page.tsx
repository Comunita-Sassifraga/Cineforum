import type { Metadata } from "next";
import { metadatiPagina } from "@/lib/anteprima";
import { messaggi } from "@/lib/i18n";
import { linguaCorrente } from "@/lib/lingua-corrente";
import { notFound, redirect } from "next/navigation";
import { AdminPersone } from "@/components/AdminPersone";
import { AdminProposte } from "@/components/AdminProposte";
import { AdminSerate } from "@/components/AdminSerate";
import { Esito } from "@/components/Esito";
import { sonoAmministratore } from "@/lib/auth/ruoli";
import { elencoPersone, proposteInAttesa } from "@/lib/db/amministrazione";
import { leggiVistaCalendario } from "@/lib/db/calendario";
import { generaCodicePresenza } from "@/lib/db/presenze";
import { clientServer } from "@/lib/db/server";
import { contestoPagina, primo, type ParametriRicerca } from "@/lib/pagina";
import { eUuid } from "@/lib/rete";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const lingua = await linguaCorrente();
  const t = messaggi(lingua);
  return metadatiPagina(lingua, t.amministrazione.titolo, { privata: true });
}

/** Chi non è amministratore trova "pagina non trovata", come se non esistesse. */
export default async function Amministrazione({ searchParams }: { searchParams: ParametriRicerca }) {
  const { lingua, t, utente } = await contestoPagina();
  if (!utente) redirect("/accedi?dopo=%2Famministrazione");
  if (!(await sonoAmministratore(await clientServer()))) notFound();

  const parametri = await searchParams;
  const richiesto = primo(parametri.codice);
  const [attesa, persone, vista] = await Promise.all([
    proposteInAttesa(utente.id),
    elencoPersone(utente.id),
    leggiVistaCalendario(),
  ]);

  // Il codice si ritrova (idempotente) solo se l'amministratore lo ha appena chiesto.
  const codice = eUuid(richiesto)
    ? { serataId: richiesto, valore: await generaCodicePresenza(utente.id, richiesto) }
    : null;

  const serate = vista.serate.map((s) => ({
    ...s,
    voti: Object.values(vista.programma.find((v) => v.serataId === s.id)?.conteggi ?? {}).reduce((a, b) => a + b, 0),
  }));

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-titolo-pagina font-grassetto">{t.amministrazione.titolo}</h1>
      <Esito codice={primo(parametri.esito)} t={t} />
      <AdminProposte attesa={attesa} approvati={vista.film} t={t} />
      <AdminSerate serate={serate} t={t} lingua={lingua} codice={codice} />
      <AdminPersone persone={persone} t={t} />
    </div>
  );
}
