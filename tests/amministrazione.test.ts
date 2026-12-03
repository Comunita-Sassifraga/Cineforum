import { describe, expect, test } from "vitest";
import { aggiungiGiorni } from "@/lib/dates";
import { calcolaProgramma } from "@/lib/voto/programma";
import { admin, come, creaUtente, emailUnica } from "./setup/db";

let giorno = 0;
async function nuovaSerata(votabile: boolean) {
  giorno += 1;
  const data = aggiungiGiorni("2060-01-01", giorno);
  const [r] = await admin<{ id: string }>(
    "insert into public.serate (data, votabile) values ($1, $2) returning id", [data, votabile]);
  return { id: r.id, data };
}
async function amministratore() {
  const id = await creaUtente(emailUnica("amm"));
  await admin("insert into public.amministratori (utente_id) values ($1)", [id]);
  return id;
}
const servizio = <T>(sql: string, parametri: unknown[]) =>
  come("service_role", null, (q) => q<T & Record<string, unknown>>(sql, parametri));

describe("solo un amministratore può usare le funzioni di amministrazione", () => {
  test.each([
    ["apri_serata_al_voto", "select public.apri_serata_al_voto($1, $2)"],
    ["imposta_serata", "select public.imposta_serata($1, $2, '21:00', 'Sala')"],
    ["rimuovi_utente", "select public.rimuovi_utente($1, $1)"],
    ["proposte_in_attesa", "select * from public.proposte_in_attesa($1)"],
    ["elenco_persone", "select * from public.elenco_persone($1)"],
  ])("%s rifiuta chi non è amministratore", async (_nome, sql) => {
    const s = await nuovaSerata(false);
    const intruso = await creaUtente(emailUnica("intruso"));
    await expect(servizio(sql, sql.includes("$2") ? [intruso, s.id] : [intruso])).rejects.toThrow(/non_autorizzato/);
    expect((await admin<{ votabile: boolean }>("select votabile from public.serate where id = $1", [s.id]))[0].votabile).toBe(false);
  });

  test("le persone non possono chiamarle direttamente", async () => {
    const amm = await amministratore();
    await expect(
      come("authenticated", amm, (q) => q("select public.apri_serata_al_voto($1, $1)", [amm])),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("serate", () => {
  test("apriSerataAlVoto rende votabile la serata", async () => {
    const amm = await amministratore();
    const s = await nuovaSerata(false);
    await servizio("select public.apri_serata_al_voto($1, $2)", [amm, s.id]);
    expect((await admin<{ votabile: boolean }>("select votabile from public.serate where id = $1", [s.id]))[0].votabile).toBe(true);
  });

  test("impostaSerata salva ora e luogo, e li toglie con null", async () => {
    const amm = await amministratore();
    const s = await nuovaSerata(true);
    await servizio("select public.imposta_serata($1, $2, '20:30', '  Sala del comune ')", [amm, s.id]);
    const [riga] = await admin<{ ora: string | null; luogo: string | null }>(
      "select to_char(ora_inizio, 'HH24:MI') as ora, luogo from public.serate where id = $1", [s.id]);
    expect(riga).toEqual({ ora: "20:30", luogo: "Sala del comune" });
    await servizio("select public.imposta_serata($1, $2, null, '')", [amm, s.id]);
    const [vuota] = await admin<{ ora: string | null; luogo: string | null }>(
      "select ora_inizio::text as ora, luogo from public.serate where id = $1", [s.id]);
    expect(vuota).toEqual({ ora: null, luogo: null });
  });

  test.each(["25:00", "9:30", "21:60", "21", "ab:cd", "21:00:00", ""])("impostaSerata rifiuta l'ora %j", async (ora) => {
    const amm = await amministratore();
    const s = await nuovaSerata(true);
    await expect(
      servizio("select public.imposta_serata($1, $2, $3, null)", [amm, s.id, ora]),
    ).rejects.toThrow(/non_valido/);
  });

  test("una serata inesistente non si modifica", async () => {
    const amm = await amministratore();
    await expect(servizio("select public.apri_serata_al_voto($1, '00000000-0000-0000-0000-000000000000')", [amm])).rejects.toThrow(/non_trovato/);
  });
});

describe("persone e proposte", () => {
  test("rimuoviUtente toglie i suoi voti: il conteggio scende e il programma si ricalcola", async () => {
    const amm = await amministratore();
    const s = await nuovaSerata(true);
    const film = await admin<{ id: string; ordine_iniziale: number; stato: "approvato" }>(
      "select id, ordine_iniziale, stato from public.film where stato = 'approvato' order by ordine_iniziale limit 2");
    const [a, b] = film;
    const [u1, u2, u3] = [await creaUtente(emailUnica("u1")), await creaUtente(emailUnica("u2")), await creaUtente(emailUnica("u3"))];
    for (const [u, f] of [[u1, b.id], [u2, b.id], [u3, a.id]]) {
      await admin("insert into public.voti_serata (utente_id, serata_id, film_id) values ($1,$2,$3)", [u, s.id, f]);
    }
    const programma = async () => {
      const voti = await admin<{ serata_id: string; film_id: string }>("select serata_id, film_id from public.voti_serata where serata_id = $1", [s.id]);
      return calcolaProgramma(
        [{ id: s.id, data: s.data, votabile: true, filmAssegnatoId: null }],
        film.map((f) => ({ id: f.id, ordineIniziale: f.ordine_iniziale, stato: f.stato })),
        voti.map((v) => ({ serataId: v.serata_id, filmId: v.film_id })),
      )[0];
    };
    const conteggio = async (f: string) =>
      Number((await admin<{ voti: string }>("select coalesce(sum(voti),0) as voti from public.conteggi_voti_serata where serata_id = $1 and film_id = $2", [s.id, f]))[0].voti);

    expect((await programma()).filmId).toBe(b.id);
    expect(await conteggio(b.id)).toBe(2);

    await servizio("select public.rimuovi_utente($1, $2)", [amm, u1]);
    await servizio("select public.rimuovi_utente($1, $2)", [amm, u2]);
    expect(await conteggio(b.id)).toBe(0);
    expect((await programma()).filmId).toBe(a.id);
    expect(await admin("select 1 from public.utenti where id = any($1)", [[u1, u2]])).toHaveLength(0);
    expect(await admin("select 1 from auth.users where id = any($1)", [[u1, u2]])).toHaveLength(0);
  });

  test("rimuoviUtente toglie anche presenze e valutazioni, e lascia le sue proposte senza nome", async () => {
    const amm = await amministratore();
    const s = await nuovaSerata(true);
    const [{ id: f }] = await admin<{ id: string }>("select id from public.film where stato = 'approvato' limit 1");
    const u = await creaUtente(emailUnica("tutto"));
    await admin("insert into public.presenze (utente_id, serata_id) values ($1,$2)", [u, s.id]);
    await admin("insert into public.valutazioni (utente_id, serata_id, film_id, voto) values ($1,$2,$3,8)", [u, s.id, f]);
    await admin(
      `insert into public.film (titolo, anno, paese, motivazione, categoria, stato, proposto_da)
       values ('Proposta di chi se ne va', 2002, 'Italia', 'prova', 'mondo', 'approvato', $1)`, [u]);
    await servizio("select public.rimuovi_utente($1, $2)", [amm, u]);
    expect(await admin("select 1 from public.presenze where utente_id = $1", [u])).toHaveLength(0);
    expect(await admin("select 1 from public.valutazioni where utente_id = $1", [u])).toHaveLength(0);
    const [p] = await admin<{ proposto_da: string | null }>("select proposto_da from public.film where titolo = 'Proposta di chi se ne va'");
    expect(p.proposto_da).toBeNull();
  });

  test("non si rimuove un amministratore (per non restare senza)", async () => {
    const amm = await amministratore();
    const altro = await amministratore();
    await expect(servizio("select public.rimuovi_utente($1, $2)", [amm, altro])).rejects.toThrow(/non_valido/);
    await expect(servizio("select public.rimuovi_utente($1, $1)", [amm])).rejects.toThrow(/non_valido/);
  });

  test("proposte_in_attesa elenca solo i film in attesa e non rivela chi li ha proposti", async () => {
    const amm = await amministratore();
    const u = await creaUtente(emailUnica("proponente"));
    await admin(
      `insert into public.film (titolo, anno, paese, motivazione, categoria, stato, proposto_da)
       values ('Da guardare', 2003, 'Spagna', 'prova', 'mondo', 'in_attesa', $1)`, [u]);
    const righe = await servizio<{ titolo: string }>("select * from public.proposte_in_attesa($1)", [amm]);
    expect(righe.map((r) => r.titolo)).toContain("Da guardare");
    expect(Object.keys(righe[0])).not.toContain("proposto_da");
    expect(Object.keys(righe[0])).not.toContain("email");
    expect(righe.every((r) => (r as Record<string, unknown>).stato === undefined)).toBe(true);
  });

  test("elenco_persone non mostra mai gli indirizzi email", async () => {
    const amm = await amministratore();
    const email = emailUnica("riservata");
    const u = await creaUtente(email);
    await admin("update public.utenti set nome_pubblico = 'Giulia' where id = $1", [u]);
    const righe = await servizio<{ id: string; nome_pubblico: string | null }>("select * from public.elenco_persone($1)", [amm]);
    expect(righe.find((r) => r.id === u)?.nome_pubblico).toBe("Giulia");
    expect(JSON.stringify(righe)).not.toContain(email);
    expect(Object.keys(righe[0])).not.toContain("email");
  });
});
