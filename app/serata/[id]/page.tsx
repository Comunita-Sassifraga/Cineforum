import Link from "next/link";
import { notFound } from "next/navigation";
import { Esito } from "@/components/Esito";
import { ElencoCandidati, type Candidato } from "@/components/ElencoCandidati";
import { FormCodice } from "@/components/FormCodice";
import { FormVoto } from "@/components/FormVoto";
import { fineModificaValutazione, finestraCodice, statoVoto } from "@/lib/calendario";
import { leggiVistaCalendario } from "@/lib/db/calendario";
import { miaPresenza, miaValutazione } from "@/lib/db/personale";
import { clientServer } from "@/lib/db/server";
import { mioVoto } from "@/lib/db/voti";
import { formattaData } from "@/lib/dates";
import { contestoPagina, primo, type ParametriRicerca } from "@/lib/pagina";
import { riempi } from "@/lib/i18n";
import { eUuid } from "@/lib/rete";
import { Locandina } from "@/components/Locandina";
import { vintoPrima } from "@/lib/voto/programma";

export const dynamic = "force-dynamic";

export default async function PaginaSerata({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: ParametriRicerca;
}) {
  const { id } = await params;
  if (!eUuid(id)) notFound();
  const { lingua, t, utente } = await contestoPagina();
  const adesso = new Date();

  const vista = await leggiVistaCalendario();
  const serata = vista.serate.find((s) => s.id === id);
  if (!serata) notFound();
  const voce = vista.programma.find((v) => v.serataId === id);

  const client = utente ? await clientServer() : null;
  const [mioFilmVotato, presente, miaVal] = client
    ? await Promise.all([mioVoto(client, id), miaPresenza(client, id), miaValutazione(client, id)])
    : [null, false, null];

  const stato = statoVoto(serata.data, adesso);
  const puoVotare = serata.votabile && stato.aperto;
  const finestra = finestraCodice(serata.data, serata.oraInizio);
  const serataIniziata = adesso >= finestra.da;
  const codiceAperto = serataIniziata && adesso <= finestra.a;
  const valutazioneAperta = adesso < fineModificaValutazione(serata.data);

  // Il film di una serata ospite è riservato a quella serata: non è tra i candidati altrove.
  const riservati = new Set(
    vista.programma
      .filter((v) => vista.serate.find((s) => s.id === v.serataId)?.aCuraDi && v.filmId)
      .map((v) => v.filmId),
  );
  const candidati: Candidato[] = serata.votabile
    ? vista.film
        .filter((film) => !riservati.has(film.id))
        .map((film) => ({
          film,
          voti: voce?.conteggi[film.id] ?? 0,
          inTesta: voce?.filmId === film.id,
          giaInProgramma: vintoPrima(vista.programma, id, film.id),
          votatoDaMe: mioFilmVotato === film.id,
        }))
        .sort((a, b) => b.voti - a.voti || a.film.titolo.localeCompare(b.film.titolo, lingua))
    : [];

  const filmDellaSerata = vista.film.find((f) => f.id === voce?.filmId) ?? null;
  const dopoSerata = serataIniziata && valutazioneAperta;

  return (
    <article className="flex flex-col gap-6">
      <Link href="/">{t.serata.indietro}</Link>
      <h1 className="text-titolo-pagina font-grassetto">{riempi(t.serata.titolo, { data: formattaData(serata.data, lingua) })}</h1>
      <Esito codice={primo((await searchParams).esito)} t={t} />

      {filmDellaSerata ? (
        <div className="flex items-start gap-4">
          <Locandina film={filmDellaSerata} t={t} className="w-32" />
          <p className="text-titolo-sezione font-grassetto">{filmDellaSerata.titolo}</p>
        </div>
      ) : null}
      {serata.aCuraDi ? <p className="text-testo-secondario">{riempi(t.calendario.aCuraDi, { chi: serata.aCuraDi })}</p> : null}

      {!serata.votabile ? (
        filmDellaSerata ? null : <p>{t.serata.daDecidereTesto}</p>
      ) : (
        <section className="flex flex-col gap-4">
          <h2 className="text-titolo-sezione font-grassetto">{t.serata.candidati}</h2>
          {!stato.aperto ? <p>{t.serata.votoChiuso}</p> : null}
          <ElencoCandidati serataId={id} candidati={candidati} t={t} puoVotare={puoVotare} connesso={utente !== null} />
          {puoVotare && !utente ? (
            <p><Link href={`/accedi?dopo=${encodeURIComponent(`/serata/${id}`)}`}>{t.serata.accediPerVotare}</Link></p>
          ) : null}
          {puoVotare ? (
            <p>
              {t.serata.propostaInvito} <Link href="/proponi">{t.serata.proponiLink}</Link>
            </p>
          ) : null}
        </section>
      )}

      {dopoSerata && filmDellaSerata ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-titolo-sezione font-grassetto">{t.presenza.titolo}</h2>
          {!utente ? (
            <p><Link href={`/accedi?dopo=${encodeURIComponent(`/serata/${id}`)}`}>{t.presenza.accediPerValutare}</Link></p>
          ) : presente ? (
            <FormVoto serataId={id} votoAttuale={miaVal} t={t} />
          ) : codiceAperto ? (
            <FormCodice serataId={id} t={t} />
          ) : null}
        </section>
      ) : null}
    </article>
  );
}
