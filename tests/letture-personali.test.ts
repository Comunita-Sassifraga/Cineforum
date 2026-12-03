import { describe, expect, test } from "vitest";
import { admin, come, creaUtente, emailUnica } from "./setup/db";

async function serataEFilm() {
  const [s] = await admin<{ id: string }>("select id from public.serate order by data limit 1");
  const [f] = await admin<{ id: string }>("select id from public.film where stato = 'approvato' order by ordine_iniziale limit 1");
  return { serata: s.id, film: f.id };
}

describe("letture personali", () => {
  test("mia_presenza e mia_valutazione dicono solo ciò che riguarda me", async () => {
    const { serata, film } = await serataEFilm();
    const io = await creaUtente(emailUnica("io"));
    const altro = await creaUtente(emailUnica("altro"));
    await admin("insert into public.presenze (utente_id, serata_id) values ($1,$2), ($3,$2)", [io, serata, altro]);
    await admin("insert into public.valutazioni (utente_id, serata_id, film_id, voto) values ($1,$2,$3,9)", [altro, serata, film]);

    const mie = await come("authenticated", io, async (q) => ({
      presenza: (await q<{ v: boolean }>("select public.mia_presenza($1) as v", [serata]))[0].v,
      voto: (await q<{ v: number | null }>("select public.mia_valutazione($1) as v", [serata]))[0].v,
    }));
    expect(mie).toEqual({ presenza: true, voto: null });

    const nessuno = await creaUtente(emailUnica("nessuno"));
    const vuote = await come("authenticated", nessuno, async (q) => ({
      presenza: (await q<{ v: boolean }>("select public.mia_presenza($1) as v", [serata]))[0].v,
      voto: (await q<{ v: number | null }>("select public.mia_valutazione($1) as v", [serata]))[0].v,
    }));
    expect(vuote).toEqual({ presenza: false, voto: null });
  });

  test("mie_proposte elenca solo le mie, con il loro stato", async () => {
    const io = await creaUtente(emailUnica("proponente"));
    const altro = await creaUtente(emailUnica("altroproponente"));
    for (const [u, titolo, stato] of [[io, "Mia uno", "in_attesa"], [io, "Mia due", "rifiutato"], [altro, "Non mia", "in_attesa"]] as const) {
      await admin(
        `insert into public.film (titolo, anno, paese, motivazione, categoria, stato, proposto_da)
         values ($1, 2001, 'Italia', 'prova', 'mondo', $2, $3)`, [titolo, stato, u]);
    }
    const righe = await come("authenticated", io, (q) =>
      q<{ titolo: string; stato: string }>("select titolo, stato from public.mie_proposte() order by titolo"),
    );
    expect(righe).toEqual([
      { titolo: "Mia due", stato: "rifiutato" },
      { titolo: "Mia uno", stato: "in_attesa" },
    ]);
  });

  test("senza accesso non si legge nulla", async () => {
    const { serata } = await serataEFilm();
    await expect(come("anon", null, (q) => q("select public.mia_presenza($1)", [serata]))).rejects.toThrow(/permission denied/);
    await expect(come("anon", null, (q) => q("select * from public.mie_proposte()"))).rejects.toThrow(/permission denied/);
  });
});
