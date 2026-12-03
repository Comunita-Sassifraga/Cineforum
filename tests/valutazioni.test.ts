import { describe, expect, test } from "vitest";
import { fineModificaValutazione } from "@/lib/calendario";
import { aggiungiGiorni } from "@/lib/dates";
import { calcolaProgramma, filmDellaSerata } from "@/lib/voto/programma";
import { admin, come, creaUtente, emailUnica } from "./setup/db";

let giorno = 0;
async function nuovaSerata() {
  giorno += 1;
  const data = aggiungiGiorni("2050-01-01", giorno);
  const [r] = await admin<{ id: string }>(
    "insert into public.serate (data, ora_inizio, votabile) values ($1, '21:00', false) returning id",
    [data],
  );
  return { id: r.id, data };
}
async function primoFilm(): Promise<string> {
  return (await admin<{ id: string }>("select id from public.film where stato = 'approvato' order by ordine_iniziale limit 1"))[0].id;
}
async function presenteIn(serata: string) {
  const u = await creaUtente(emailUnica("valuta"));
  await admin("insert into public.presenze (utente_id, serata_id) values ($1,$2)", [u, serata]);
  return u;
}
const valuta = (utente: string, serata: string, film: string | null, voto: number, adesso: Date) =>
  come("service_role", null, (q) =>
    q<{ e: string }>("select public.valuta_film($1,$2,$3,$4,$5) as e", [utente, serata, film, voto, adesso.toISOString()]),
  ).then((r) => r[0].e);
const riga = (utente: string, serata: string) =>
  admin<{ film_id: string; voto: number }>("select film_id, voto from public.valutazioni where utente_id = $1 and serata_id = $2", [utente, serata]);


describe("valutare un film", () => {
  test("senza presenza: non_presente", async () => {
    const s = await nuovaSerata();
    const u = await creaUtente(emailUnica("assente"));
    expect(await valuta(u, s.id, await primoFilm(), 8, new Date(`${s.data}T20:00:00Z`))).toBe("non_presente");
    expect(await riga(u, s.id)).toHaveLength(0);
  });

  test.each([0, 11, 7.5, NaN, -3])("il voto %s è voto_non_valido", async (voto) => {
    const s = await nuovaSerata();
    const u = await presenteIn(s.id);
    expect(await valuta(u, s.id, await primoFilm(), voto, new Date(`${s.data}T20:00:00Z`))).toBe("voto_non_valido");
    expect(await riga(u, s.id)).toHaveLength(0);
  });

  test("1 e 10 sono accettati", async () => {
    const s = await nuovaSerata();
    const film = await primoFilm();
    const a = await presenteIn(s.id);
    const b = await presenteIn(s.id);
    const t = new Date(`${s.data}T20:00:00Z`);
    expect(await valuta(a, s.id, film, 1, t)).toBe("ok");
    expect(await valuta(b, s.id, film, 10, t)).toBe("ok");
    expect((await riga(a, s.id))[0].voto).toBe(1);
    expect((await riga(b, s.id))[0].voto).toBe(10);
  });

  test("si può cambiare il voto fino a un istante prima della fine, dopo è chiusa", async () => {
    const s = await nuovaSerata();
    const film = await primoFilm();
    const u = await presenteIn(s.id);
    const fine = fineModificaValutazione(s.data);
    expect(await valuta(u, s.id, film, 5, new Date(`${s.data}T20:00:00Z`))).toBe("ok");
    expect(await valuta(u, s.id, film, 9, new Date(fine.getTime() - 1))).toBe("ok");
    expect((await riga(u, s.id))[0].voto).toBe(9);
    expect(await valuta(u, s.id, film, 2, fine)).toBe("chiusa");
    expect((await riga(u, s.id))[0].voto).toBe(9);
    // Anche un primo voto, dopo la fine, è chiuso.
    const tardivo = await presenteIn(s.id);
    expect(await valuta(tardivo, s.id, film, 7, fine)).toBe("chiusa");
    expect(await riga(tardivo, s.id)).toHaveLength(0);
  });

  test("cambiare il voto non sposta la valutazione su un altro film", async () => {
    const s = await nuovaSerata();
    const [a, b] = (await admin<{ id: string }>("select id from public.film where stato = 'approvato' order by ordine_iniziale limit 2")).map((f) => f.id);
    const u = await presenteIn(s.id);
    const t = new Date(`${s.data}T20:00:00Z`);
    await valuta(u, s.id, a, 5, t);
    await valuta(u, s.id, b, 8, t);
    expect(await riga(u, s.id)).toEqual([{ film_id: a, voto: 8 }]);
  });

  test("una serata senza film non si valuta", async () => {
    const s = await nuovaSerata();
    const u = await presenteIn(s.id);
    expect(await valuta(u, s.id, null, 6, new Date(`${s.data}T20:00:00Z`))).toBe("senza_film");
  });

  test("le persone non possono chiamare valuta_film", async () => {
    const s = await nuovaSerata();
    const u = await presenteIn(s.id);
    await expect(
      come("authenticated", u, (q) => q("select public.valuta_film($1,$2,$3,5,now())", [u, s.id, null])),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("il film valutato è quello del programma", () => {
  test("il film salvato è quello del programma per quella serata", async () => {
    // Come leggiProgramma: serate, film e voti letti dal database, poi calcolaProgramma.
    const [s] = await admin<{ id: string; data: string; votabile: boolean; film_assegnato_id: string | null }>(
      "select id, to_char(data,'YYYY-MM-DD') as data, votabile, film_assegnato_id from public.serate where film_assegnato_id is not null order by data limit 1",
    );
    const film = await admin<{ id: string; ordine_iniziale: number | null; stato: "approvato" }>("select id, ordine_iniziale, stato from public.film");
    const voti = await admin<{ serata_id: string; film_id: string }>("select serata_id, film_id from public.voti_serata");
    const programma = calcolaProgramma(
      [{ id: s.id, data: s.data, votabile: s.votabile, filmAssegnatoId: s.film_assegnato_id }],
      film.map((f) => ({ id: f.id, ordineIniziale: f.ordine_iniziale ?? 1e9, stato: f.stato })),
      voti.map((v) => ({ serataId: v.serata_id, filmId: v.film_id })),
    );
    const atteso = filmDellaSerata(programma, s.id);
    expect(atteso).not.toBeNull();

    const u = await creaUtente(emailUnica("programma"));
    await admin("insert into public.presenze (utente_id, serata_id) values ($1,$2)", [u, s.id]);
    expect(await valuta(u, s.id, atteso, 7, new Date(`${s.data}T20:00:00Z`))).toBe("ok");
    expect((await riga(u, s.id))[0].film_id).toBe(atteso);
  });

  test("filmDellaSerata: serata assente o vuota dà null", () => {
    expect(filmDellaSerata([], "x")).toBeNull();
    expect(filmDellaSerata([{ serataId: "x", filmId: null, conteggi: {} }], "x")).toBeNull();
  });
});
