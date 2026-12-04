import { describe, expect, test } from "vitest";
import { chiusuraVoto, generaDateSerate } from "@/lib/calendario";
import { PASSO_GIORNI, PRIMA_SERATA, ULTIMA_DATA } from "@/config/cineforum";
import { admin, come, creaUtente, emailUnica } from "./setup/db";

type Esito = { esito: string };

async function serate() {
  return admin<{ id: string; data: string }>(
    "select id, to_char(data,'YYYY-MM-DD') as data from public.serate where votabile order by data",
  );
}
async function filmApprovati() {
  return (await admin<{ id: string }>("select id from public.film where stato = 'approvato' order by ordine_iniziale")).map((f) => f.id);
}

/** Vota "alle" un istante preciso: la variante con orario è riservata al backend e ai test. */
const vota = (utente: string, serata: string, film: string, adesso: Date) =>
  come("service_role", utente, (q) =>
    q<Esito>("select public.vota_serata_a($1,$2,$3) as esito", [serata, film, adesso.toISOString()]),
  ).then((r) => r[0].esito);

const righe = (utente: string, serata: string) =>
  admin<{ film_id: string }>("select film_id from public.voti_serata where utente_id = $1 and serata_id = $2", [utente, serata]);

const PRESTO = new Date("2027-01-01T10:00:00Z");

describe("voto sulle serate", () => {
  test("un voto a testa per serata: votare di nuovo cambia il film, una sola riga", async () => {
    const [s] = await serate();
    const [a, b] = await filmApprovati();
    const u = await creaUtente(emailUnica("cambia"));
    expect(await vota(u, s.id, a, PRESTO)).toBe("ok");
    expect(await vota(u, s.id, b, PRESTO)).toBe("ok");
    expect(await righe(u, s.id)).toEqual([{ film_id: b }]);
  });

  test("un istante prima della chiusura il voto è accettato, alla chiusura è rifiutato con chiuso", async () => {
    const [s] = await serate();
    const [a] = await filmApprovati();
    const u = await creaUtente(emailUnica("chiusura"));
    const chiusura = chiusuraVoto(s.data);
    expect(await vota(u, s.id, a, new Date(chiusura.getTime() - 1))).toBe("ok");
    const v = await creaUtente(emailUnica("chiusura2"));
    expect(await vota(v, s.id, a, chiusura)).toBe("chiuso");
    expect(await righe(v, s.id)).toHaveLength(0);
  });

  test("una serata non votabile rifiuta con serata_non_votabile", async () => {
    const [{ id }] = await admin<{ id: string }>("select id from public.serate where not votabile limit 1");
    const [a] = await filmApprovati();
    const u = await creaUtente(emailUnica("nonvotabile"));
    expect(await vota(u, id, a, PRESTO)).toBe("serata_non_votabile");
  });

  test("una serata inesistente rifiuta con serata_non_votabile", async () => {
    const [a] = await filmApprovati();
    const u = await creaUtente(emailUnica("inesistente"));
    expect(await vota(u, "00000000-0000-0000-0000-000000000000", a, PRESTO)).toBe("serata_non_votabile");
  });

  test("le ultime tre serate si votano, e i loro film di partenza non sono riservati", async () => {
    const ultime = await admin<{ id: string }>(
      "select id from public.serate where data in ('2027-05-26','2027-06-09','2027-06-23') and votabile",
    );
    expect(ultime).toHaveLength(3);
    const [a] = await filmApprovati();
    const [{ id: stranamore }] = await admin<{ id: string }>("select id from public.film where titolo = 'Il dottor Stranamore'");
    const u = await creaUtente(emailUnica("ultime"));
    for (const s of ultime) expect(await vota(u, s.id, a, PRESTO)).toBe("ok");
    const [primo] = await serate();
    expect(await vota(u, primo.id, stranamore, PRESTO)).toBe("ok");
  });

  test("il film fisso di una serata (ospite o già deciso) non si vota nelle altre serate", async () => {
    const [s] = await serate();
    const u = await creaUtente(emailUnica("ospite"));
    for (const titolo of ["Siccità", "Le otto montagne"]) {
      const [{ id }] = await admin<{ id: string }>("select id from public.film where titolo = $1", [titolo]);
      expect(await vota(u, s.id, id, PRESTO), titolo).toBe("film_non_votabile");
    }
  });

  test("la serata ospite del 3 marzo non è votabile", async () => {
    const u = await creaUtente(emailUnica("tremarzo"));
    const [{ id: serataId }] = await admin<{ id: string }>("select id from public.serate where data = '2027-03-03'");
    const [{ id }] = await admin<{ id: string }>("select id from public.film where titolo = 'Persepolis'");
    expect(await vota(u, serataId, id, PRESTO)).toBe("serata_non_votabile");
  });

  test("un film in_attesa, ritirato o inesistente rifiuta con film_non_votabile", async () => {
    const [s] = await serate();
    const u = await creaUtente(emailUnica("filmno"));
    for (const stato of ["in_attesa", "ritirato"]) {
      const [{ id }] = await admin<{ id: string }>(
        `insert into public.film (titolo, anno, paese, motivazione, categoria, stato)
         values ($1, 2000, 'Italia', 'prova', 'mondo', $2) returning id`,
        [`Film ${stato} ${u}`, stato],
      );
      expect(await vota(u, s.id, id, PRESTO), stato).toBe("film_non_votabile");
    }
    expect(await vota(u, s.id, "00000000-0000-0000-0000-000000000000", PRESTO)).toBe("film_non_votabile");
    expect(await righe(u, s.id)).toHaveLength(0);
  });

  test("si può votare lo stesso film in due serate diverse", async () => {
    const [s1, s2] = await serate();
    const [a] = await filmApprovati();
    const u = await creaUtente(emailUnica("duesere"));
    expect(await vota(u, s1.id, a, PRESTO)).toBe("ok");
    expect(await vota(u, s2.id, a, PRESTO)).toBe("ok");
  });

  test("ritira_voto toglie il voto prima della chiusura e dopo la chiusura è rifiutato", async () => {
    const [s] = await serate();
    const [a] = await filmApprovati();
    const u = await creaUtente(emailUnica("ritira"));
    await vota(u, s.id, a, PRESTO);
    const chiusura = chiusuraVoto(s.data);
    const dopo = await come("service_role", u, (q) =>
      q<Esito>("select public.ritira_voto_a($1,$2) as esito", [s.id, chiusura.toISOString()]),
    );
    expect(dopo[0].esito).toBe("chiuso");
    expect(await righe(u, s.id)).toHaveLength(1);
    const prima = await come("service_role", u, (q) =>
      q<Esito>("select public.ritira_voto_a($1,$2) as esito", [s.id, new Date(chiusura.getTime() - 1).toISOString()]),
    );
    expect(prima[0].esito).toBe("ok");
    expect(await righe(u, s.id)).toHaveLength(0);
  });
});

describe("accesso alle funzioni", () => {
  test("le varianti con orario non sono chiamabili da una persona", async () => {
    const [s] = await serate();
    const [a] = await filmApprovati();
    const u = await creaUtente(emailUnica("spoof"));
    await expect(
      come("authenticated", u, (q) => q("select public.vota_serata_a($1,$2,$3)", [s.id, a, PRESTO.toISOString()])),
    ).rejects.toThrow(/permission denied/);
    await expect(
      come("authenticated", u, (q) => q("select public.ritira_voto_a($1,$2)", [s.id, PRESTO.toISOString()])),
    ).rejects.toThrow(/permission denied/);
  });

  test("la persona vota con l'orario del database, mio_voto restituisce solo il suo", async () => {
    const [s] = await serate();
    const [a, b] = await filmApprovati();
    const u = await creaUtente(emailUnica("sua"));
    const altro = await creaUtente(emailUnica("altro"));
    // Il 2027 è nel futuro: ora il voto è aperto.
    const [r] = await come("authenticated", u, (q) => q<Esito>("select public.vota_serata($1,$2) as esito", [s.id, a]));
    expect(r.esito).toBe("ok");
    await come("authenticated", altro, (q) => q("select public.vota_serata($1,$2)", [s.id, b]));
    const [mio] = await come("authenticated", u, (q) => q<{ f: string | null }>("select public.mio_voto($1) as f", [s.id]));
    expect(mio.f).toBe(a);
    const [nessuno] = await come("authenticated", await creaUtente(emailUnica("senzavoto")), (q) =>
      q<{ f: string | null }>("select public.mio_voto($1) as f", [s.id]),
    );
    expect(nessuno.f).toBeNull();
  });

  test("senza accesso non si vota", async () => {
    const [s] = await serate();
    const [a] = await filmApprovati();
    await expect(come("anon", null, (q) => q("select public.vota_serata($1,$2)", [s.id, a]))).rejects.toThrow(/permission denied/);
  });
});

describe("chiusura del voto: SQL e TypeScript coincidono", () => {
  test("chiusura_voto(data) = chiusuraVoto(data) per ogni serata e per i giorni a cavallo dell'ora legale", async () => {
    const date = [...generaDateSerate(PRIMA_SERATA, PASSO_GIORNI, ULTIMA_DATA), "2027-04-03", "2027-04-04", "2027-03-28", "2027-10-31"];
    for (const data of date) {
      const [r] = await admin<{ t: Date }>("select public.chiusura_voto($1::date) as t", [data]);
      expect(r.t.toISOString(), data).toBe(chiusuraVoto(data).toISOString());
    }
  });
});
