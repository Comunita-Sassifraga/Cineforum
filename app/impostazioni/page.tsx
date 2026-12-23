import type { Metadata } from "next";
import { metadatiPagina } from "@/lib/anteprima";
import { messaggi } from "@/lib/i18n";
import { linguaCorrente } from "@/lib/lingua-corrente";
import Link from "next/link";
import { cancellaAccountAction, salvaAvvisiAction, salvaNomeAction } from "@/app/impostazioni/actions";
import { Esito } from "@/components/Esito";
import { SelettoreLingua } from "@/components/SelettoreLingua";
import { bottoneDistruttivo, bottoneSecondario, campo, notaControllo } from "@/components/controlli";
import { BottoneInvio } from "@/components/InAttesa";
import { NOME_PUBBLICO_MAX } from "@/lib/nome-pubblico";
import { sonoAmministratore } from "@/lib/auth/ruoli";
import { avvisiEmailAttivi, nomePubblicoAttuale } from "@/lib/db/diritti";
import { clientServer } from "@/lib/db/server";
import { contestoPagina, primo, type ParametriRicerca } from "@/lib/pagina";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const lingua = await linguaCorrente();
  const t = messaggi(lingua);
  return metadatiPagina(lingua, t.impostazioni.titolo, { privata: true });
}

export default async function Impostazioni({ searchParams }: { searchParams: ParametriRicerca }) {
  const { lingua, t, utente } = await contestoPagina();
  if (!utente) redirect("/accedi?dopo=%2Fimpostazioni");
  const client = await clientServer();
  const [nome, amministratore, avvisi] = await Promise.all([
    nomePubblicoAttuale(client, utente.id),
    sonoAmministratore(client),
    avvisiEmailAttivi(client, utente.id),
  ]);
  const i = t.impostazioni;

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-titolo-pagina font-grassetto">{i.titolo}</h1>
      <Esito codice={primo((await searchParams).esito)} t={t} />

      <section className="flex flex-col gap-2">
        <h2 className="text-titolo-sezione font-grassetto">{i.nomeTitolo}</h2>
        <form action={salvaNomeAction} className="flex flex-col gap-2">
          <label htmlFor="nome" className={notaControllo}>{i.nomeSpiegazione}</label>
          <input id="nome" name="nome" defaultValue={nome ?? ""} maxLength={NOME_PUBBLICO_MAX} aria-label={i.etichettaNome} className={campo} />
          <BottoneInvio className={bottoneSecondario}>{i.salvaNome}</BottoneInvio>
        </form>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-titolo-sezione font-grassetto">{i.linguaTitolo}</h2>
        <p className="text-nota text-testo-secondario">{i.linguaSpiegazione}</p>
        <SelettoreLingua lingua={lingua} />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-titolo-sezione font-grassetto">{i.avvisiTitolo}</h2>
        <form action={salvaAvvisiAction} className="flex flex-col gap-2">
          <p className="text-nota text-testo-secondario">{i.avvisiSpiegazione}</p>
          <label className="flex min-h-tocco items-center gap-2">
            <input type="checkbox" name="avvisi" defaultChecked={avvisi} />
            {i.avvisiEtichetta}
          </label>
          <BottoneInvio className={bottoneSecondario}>{i.salvaAvvisi}</BottoneInvio>
        </form>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-titolo-sezione font-grassetto">{i.datiTitolo}</h2>
        <p className="text-nota text-testo-secondario">{i.datiSpiegazione}</p>
        <p>
          <a href="/impostazioni/dati" download className={bottoneSecondario}>{i.datiPulsante}</a>
        </p>
      </section>

      {amministratore ? (
        <p><Link href="/amministrazione">{i.amministrazione}</Link></p>
      ) : null}

      <section className="flex flex-col gap-2">
        <h2 className="text-titolo-sezione font-grassetto">{i.cancellaTitolo}</h2>
        <form action={cancellaAccountAction} className="flex flex-col gap-2">
          <p>{i.cancellaSpiegazione}</p>
          <label className="flex min-h-tocco items-center gap-2">
            <input type="checkbox" name="conferma" required />
            {i.confermaCancella}
          </label>
          <BottoneInvio className={bottoneDistruttivo}>{i.pulsanteCancella}</BottoneInvio>
        </form>
      </section>
    </div>
  );
}
