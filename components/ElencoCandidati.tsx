import { votaAction, togliVotoAction } from "@/app/serata/[id]/actions";
import { bottonePrimario, bottoneSecondario } from "@/components/controlli";
import { BottoneInvio } from "@/components/InAttesa";
import type { FilmPubblico } from "@/lib/db/calendario";
import { Locandina } from "@/components/Locandina";
import { metaFilm } from "@/lib/film-meta";
import { riempi, type Lingua, type Messaggi } from "@/lib/i18n";
import { linkScheda } from "@/lib/scheda-film";

export type Candidato = {
  film: FilmPubblico;
  voti: number;
  inTesta: boolean;
  giaInProgramma: boolean;
  votatoDaMe: boolean;
};

/** I film tra cui scegliere, con i conteggi e il pulsante per votare. */
export function ElencoCandidati({
  serataId, candidati, t, lingua, puoVotare, connesso,
}: {
  serataId: string;
  candidati: Candidato[];
  t: Messaggi;
  lingua: Lingua;
  /** Il voto è aperto per questa serata. */
  puoVotare: boolean;
  connesso: boolean;
}) {
  if (candidati.length === 0) return <p>{t.serata.nessunCandidato}</p>;
  return (
    <ul className="flex flex-col">
      {candidati.map(({ film, voti, inTesta, giaInProgramma, votatoDaMe }) => (
        <li key={film.id} className="flex items-start gap-4 border-b border-linea py-4">
          <Locandina film={film} t={t} />
          <div className="flex flex-col gap-2">
          <h3 className="text-titolo-sezione font-grassetto">{film.titolo}</h3>
          {film.regista ? <p className="text-testo-secondario">{riempi(t.serata.diRegista, { regista: film.regista })}</p> : null}
          <p className="text-nota text-testo-secondario">
            {metaFilm(t, film)}
          </p>
          {film.motivazione ? <p>{film.motivazione}</p> : null}
          {film.nomeProponente ? (
            <p className="text-nota text-testo-secondario">{riempi(t.serata.proposto, { nome: film.nomeProponente })}</p>
          ) : null}
          <p>
            <a href={linkScheda(film, lingua)} target="_blank" rel="noopener noreferrer">{t.serata.scheda}</a>
          </p>
          <p className="font-grassetto">
            {riempi(t.serata.voti, { voti })}
            {inTesta ? ` · ${t.serata.inTesta}` : ""}
          </p>
          {giaInProgramma ? <p className="text-avviso">{t.serata.giaInProgramma}</p> : null}
          {votatoDaMe ? <p className="font-grassetto text-verde-testo">{t.serata.haiVotato}</p> : null}

          {puoVotare && connesso && !giaInProgramma ? (
            votatoDaMe ? (
              <form action={togliVotoAction}>
                <input type="hidden" name="serataId" value={serataId} />
                <BottoneInvio className={bottoneSecondario}>{t.serata.togliVoto}</BottoneInvio>
              </form>
            ) : (
              <form action={votaAction}>
                <input type="hidden" name="serataId" value={serataId} />
                <input type="hidden" name="filmId" value={film.id} />
                <BottoneInvio className={bottonePrimario}>{t.serata.votaQuesto}</BottoneInvio>
              </form>
            )
          ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
