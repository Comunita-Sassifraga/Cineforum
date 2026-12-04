import { CartaSerata } from "@/components/CartaSerata";
import { LuogoConMappa } from "@/components/LuogoConMappa";
import { SEDE_NOME } from "@/config/cineforum";
import { leggiVistaCalendario } from "@/lib/db/calendario";
import { contestoPagina } from "@/lib/pagina";

export const dynamic = "force-dynamic";

/** Il calendario: si vede senza account. */
export default async function Calendario() {
  const { lingua, t } = await contestoPagina();
  const vista = await leggiVistaCalendario();
  const adesso = new Date();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-titolo-pagina font-grassetto">{t.calendario.titolo}</h1>
      <p>{t.calendario.introduzione}</p>
      <LuogoConMappa luogo={SEDE_NOME} t={t} />
      <ul className="flex flex-col">
        {vista.serate.map((serata) => {
          const filmId = vista.programma.find((v) => v.serataId === serata.id)?.filmId;
          const film = vista.film.find((f) => f.id === filmId) ?? null;
          return <CartaSerata key={serata.id} serata={serata} film={film} t={t} lingua={lingua} adesso={adesso} />;
        })}
      </ul>
    </div>
  );
}
