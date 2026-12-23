import Link from "next/link";
import { statoVoto } from "@/lib/calendario";
import type { FilmPubblico, SerataPubblica } from "@/lib/db/calendario";
import { formattaData } from "@/lib/dates";
import { TestoCollegamento } from "@/components/InAttesa";
import { Locandina } from "@/components/Locandina";
import { metaFilm } from "@/lib/film-meta";
import { riempi, type Lingua, type Messaggi } from "@/lib/i18n";

/** Una riga del calendario: la data, il film in testa e a che punto è il voto. */
export function CartaSerata({
  serata, film, t, lingua, adesso,
}: {
  serata: SerataPubblica;
  film: FilmPubblico | null;
  t: Messaggi;
  lingua: Lingua;
  adesso: Date;
}) {
  const stato = statoVoto(serata.data, adesso);
  const daDecidere = !serata.votabile && !film;
  const riga = daDecidere
    ? t.calendario.daDecidere
    : !serata.votabile
      ? null
      : !stato.aperto
        ? t.calendario.votoChiuso
        : stato.giorniAllaChiusura <= 1
          ? t.calendario.chiudeStanotte
          : riempi(t.calendario.chiudeTra, { giorni: stato.giorniAllaChiusura });

  return (
    <li className="border-b border-linea py-4">
      <Link href={`/serata/${serata.id}`} className="flex items-start gap-4 text-testo no-underline">
        <Locandina film={film} t={t} />
        <span className="flex flex-col gap-1">
        <span className="text-nota text-testo-secondario">
          {formattaData(serata.data, lingua)}
          {serata.oraInizio ? ` · ${riempi(t.calendario.alleOre, { ora: serata.oraInizio })}` : ""}
          {serata.luogo ? ` · ${serata.luogo}` : ""}
        </span>
        <span className="text-titolo-sezione font-grassetto">{film ? film.titolo : t.calendario.nessunFilm}</span>
        {film ? (
          <span className="text-nota text-testo-secondario">
            {metaFilm(t, film)}
          </span>
        ) : null}
        {serata.aCuraDi ? (
          <span className="text-nota text-testo-secondario">{riempi(t.calendario.aCuraDi, { chi: serata.aCuraDi })}</span>
        ) : null}
        {riga ? <span className="font-grassetto text-verde-testo">{riga}</span> : null}
        <TestoCollegamento className="text-verde-testo underline">{t.calendario.apri}</TestoCollegamento>
        </span>
      </Link>
    </li>
  );
}
