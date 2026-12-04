import { describe, expect, test } from "vitest";
import { EMAIL_AVVISI_MAX_AL_GIORNO, ORA_INIZIO_SERATA } from "@/config/limits";
import { aggiungiGiorni } from "@/lib/dates";
import { admin, come, creaUtente, emailUnica } from "./setup/db";

let giorno = 0;
async function nuovaSerata(conOra = false) {
  giorno += 1;
  const [r] = await admin<{ id: string }>(
    conOra
      ? "insert into public.serate (data, votabile, ora_inizio) values ($1, true, '18:30') returning id"
      : "insert into public.serate (data, votabile) values ($1, true) returning id",
    [aggiungiGiorni("2072-01-01", giorno)],
  );
  return r.id;
}
const prenota = (serata: string) =>
  come("service_role", null, (q) =>
    q<{ utente_id: string; email: string; lingua: string }>("select * from public.prenota_destinatari_avviso($1)", [serata]));
const annulla = (serata: string, utenti: string[]) =>
  come("service_role", null, (q) => q("select public.annulla_prenotazione_avviso($1, $2::uuid[])", [serata, utenti]));

describe("ora d'inizio delle serate", () => {
  test("le serate già in calendario iniziano alle 21:00", async () => {
    const calendario = await admin<{ ora: string }>(
      "select distinct to_char(ora_inizio, 'HH24:MI') as ora from public.serate where data between '2027-01-01' and '2027-12-31' and a_cura_di is null and luogo = 'Teatro comunale di Ronco Canavese'");
    expect(calendario.map((c) => c.ora)).toContain("21:00");
  });

  test("una serata nuova senza ora scritta parte alle 21:00, quanto dice la configurazione", async () => {
    const id = await nuovaSerata();
    const [r] = await admin<{ ora: string }>("select to_char(ora_inizio, 'HH24:MI') as ora from public.serate where id = $1", [id]);
    expect(r.ora).toBe(ORA_INIZIO_SERATA);
  });

  test("un'ora scritta a mano resta quella", async () => {
    const id = await nuovaSerata(true);
    const [r] = await admin<{ ora: string }>("select to_char(ora_inizio, 'HH24:MI') as ora from public.serate where id = $1", [id]);
    expect(r.ora).toBe("18:30");
  });
});

describe("interruttore degli avvisi per email", () => {
  test("è acceso di default", async () => {
    const u = await creaUtente(emailUnica("avvisi"));
    const [r] = await admin<{ avvisi_email: boolean }>("select avvisi_email from public.utenti where id = $1", [u]);
    expect(r.avvisi_email).toBe(true);
  });

  test("la persona lo cambia per sé e non per gli altri", async () => {
    const io = await creaUtente(emailUnica("io"));
    const altro = await creaUtente(emailUnica("altro"));
    await come("authenticated", io, (q) => q("update public.utenti set avvisi_email = false where id = $1", [io]));
    await come("authenticated", io, (q) => q("update public.utenti set avvisi_email = false where id = $1", [altro]));
    const [a] = await admin<{ avvisi_email: boolean }>("select avvisi_email from public.utenti where id = $1", [io]);
    const [b] = await admin<{ avvisi_email: boolean }>("select avvisi_email from public.utenti where id = $1", [altro]);
    expect({ io: a.avvisi_email, altro: b.avvisi_email }).toEqual({ io: false, altro: true });
  });

  test("compare nella copia dei dati personali", async () => {
    const u = await creaUtente(emailUnica("copia"));
    await admin("update public.utenti set avvisi_email = false where id = $1", [u]);
    const [r] = await come("authenticated", u, (q) =>
      q<{ d: { profilo: { avvisi_email: boolean } } }>("select public.miei_dati() as d"));
    expect(r.d.profilo.avvisi_email).toBe(false);
  });
});

describe("prenota_destinatari_avviso", () => {
  test("dà indirizzo e lingua di chi ha l'interruttore acceso, e non di chi l'ha spento", async () => {
    const serata = await nuovaSerata();
    const emailSi = emailUnica("si");
    const si = await creaUtente(emailSi);
    await admin("update public.utenti set lingua = 'fr' where id = $1", [si]);
    const no = await creaUtente(emailUnica("no"));
    await admin("update public.utenti set avvisi_email = false where id = $1", [no]);

    const destinatari = await prenota(serata);

    const mio = destinatari.find((d) => d.utente_id === si);
    expect(mio).toEqual({ utente_id: si, email: emailSi, lingua: "fr" });
    expect(destinatari.find((d) => d.utente_id === no)).toBeUndefined();
  });

  test("una seconda chiamata per la stessa serata non dà più nessuno: ognuno riceve l'avviso una volta sola", async () => {
    const serata = await nuovaSerata();
    const u = await creaUtente(emailUnica("una-volta"));
    expect((await prenota(serata)).some((d) => d.utente_id === u)).toBe(true);
    expect(await prenota(serata)).toEqual([]);
  });

  test("lo stesso utente riceve l'avviso di un'altra serata", async () => {
    const prima = await nuovaSerata();
    const seconda = await nuovaSerata();
    const u = await creaUtente(emailUnica("due-serate"));
    await prenota(prima);
    expect((await prenota(seconda)).some((d) => d.utente_id === u)).toBe(true);
  });

  test("annullare la prenotazione di chi non ha ricevuto l'email permette di riprovare solo per lui", async () => {
    const serata = await nuovaSerata();
    const fallito = await creaUtente(emailUnica("fallito"));
    const riuscito = await creaUtente(emailUnica("riuscito"));
    await prenota(serata);

    await annulla(serata, [fallito]);

    const dopo = await prenota(serata);
    expect(dopo.some((d) => d.utente_id === fallito)).toBe(true);
    expect(dopo.some((d) => d.utente_id === riuscito)).toBe(false);
  });

  test("chi spegne l'interruttore dopo la prenotazione non ha altri avvisi, e chi cancella l'account non lascia tracce", async () => {
    const serata = await nuovaSerata();
    const u = await creaUtente(emailUnica("addio"));
    await prenota(serata);
    expect(await admin("select 1 from public.avvisi_serata_inviati where utente_id = $1", [u])).toHaveLength(1);
    await come("service_role", null, (q) => q("select public.cancella_mio_account($1)", [u]));
    expect(await admin("select 1 from public.avvisi_serata_inviati where utente_id = $1", [u])).toHaveLength(0);
  });

  test("solo il backend può prenotare o annullare", async () => {
    const serata = await nuovaSerata();
    const u = await creaUtente(emailUnica("porta"));
    await expect(come("authenticated", u, (q) => q("select * from public.prenota_destinatari_avviso($1)", [serata])))
      .rejects.toThrow(/permission denied/);
    await expect(come("anon", null, (q) => q("select * from public.prenota_destinatari_avviso($1)", [serata])))
      .rejects.toThrow(/permission denied/);
    await expect(come("authenticated", u, (q) => q("select public.annulla_prenotazione_avviso($1, '{}')", [serata])))
      .rejects.toThrow(/permission denied/);
  });

  test("la tabella dei registri è chiusa: nessuna persona la legge", async () => {
    const u = await creaUtente(emailUnica("chiusa"));
    await expect(come("authenticated", u, (q) => q("select * from public.avvisi_serata_inviati"))).rejects.toThrow(
      /permission denied/);
  });
});

const oggi = async () => {
  const [r] = await admin<{ n: string }>(
    `select (select count(*) from public.avvisi_serata_inviati where prenotato_il >= date_trunc('day', now() at time zone 'utc') at time zone 'utc')
          + (select count(*) from public.promemoria_voto_inviati where prenotato_il >= date_trunc('day', now() at time zone 'utc') at time zone 'utc') as n`);
  return Number(r.n);
};
const prenotaConTetto = (serata: string, tetto: number) =>
  come("service_role", null, (q) =>
    q<{ utente_id: string }>("select * from public.prenota_destinatari_avviso($1, $2)", [serata, tetto]));
const promemoria = (serata: string, tetto: number | null = null) =>
  come("service_role", null, (q) =>
    q<{ utente_id: string; email: string; lingua: string }>("select * from public.prenota_destinatari_promemoria($1, $2)", [serata, tetto]));

describe("tetto giornaliero delle email", () => {
  test("il tetto di partenza lascia posto alle email di accesso", () => {
    expect(EMAIL_AVVISI_MAX_AL_GIORNO).toBeLessThan(100);
    expect(EMAIL_AVVISI_MAX_AL_GIORNO).toBeGreaterThan(0);
  });

  test("prenota solo fino al tetto; il resto va al giorno dopo, senza doppioni", async () => {
    for (const nome of ["t1", "t2", "t3"]) await creaUtente(emailUnica(nome));
    const serata = await nuovaSerata();

    const primo = await prenotaConTetto(serata, (await oggi()) + 2);
    expect(primo).toHaveLength(2);
    expect(await prenotaConTetto(serata, await oggi())).toEqual([]); // tetto raggiunto: nessuno oggi

    // Il giorno dopo: le prenotazioni di ieri non contano più per il tetto.
    await admin("update public.avvisi_serata_inviati set prenotato_il = now() - interval '2 days' where serata_id = $1", [serata]);
    const secondo = await prenotaConTetto(serata, (await oggi()) + 2);
    expect(secondo).toHaveLength(2);
    const primi = new Set(primo.map((d) => d.utente_id));
    expect(secondo.some((d) => primi.has(d.utente_id))).toBe(false);
  });

  test("chi non ha ricevuto l'email rimette in gioco il suo posto nel tetto", async () => {
    const serata = await nuovaSerata();
    await creaUtente(emailUnica("posto"));
    const tetto = (await oggi()) + 1;
    const [uno] = await prenotaConTetto(serata, tetto);
    expect(await prenotaConTetto(serata, tetto)).toEqual([]);
    await annulla(serata, [uno.utente_id]);
    expect(await prenotaConTetto(serata, tetto)).toHaveLength(1);
  });

  test("il tetto è unico per avvisi e promemoria", async () => {
    const serata = await nuovaSerata();
    const altra = await nuovaSerata();
    await creaUtente(emailUnica("misto"));
    const tetto = (await oggi()) + 1;
    expect(await prenotaConTetto(serata, tetto)).toHaveLength(1);
    expect(await promemoria(altra, tetto)).toEqual([]);
  });
});

describe("prenota_destinatari_promemoria", () => {
  async function votaPer(serata: string, utente: string) {
    const [f] = await admin<{ id: string }>(
      `insert into public.film (titolo, anno, paese, motivazione, categoria, stato)
       values ('Film per il promemoria', 2001, 'Italia', 'x', 'mondo', 'approvato') returning id`);
    await admin("insert into public.voti_serata (serata_id, utente_id, film_id) values ($1, $2, $3)", [serata, utente, f.id]);
  }

  test("scrive a chi non ha votato la serata, non a chi ha votato né a chi ha spento l'interruttore", async () => {
    const serata = await nuovaSerata();
    const senzaVoto = await creaUtente(emailUnica("senza-voto"));
    const votante = await creaUtente(emailUnica("votante"));
    const spento = await creaUtente(emailUnica("spento"));
    await admin("update public.utenti set avvisi_email = false where id = $1", [spento]);
    await votaPer(serata, votante);

    const ids = (await promemoria(serata)).map((d) => d.utente_id);

    expect(ids).toContain(senzaVoto);
    expect(ids).not.toContain(votante);
    expect(ids).not.toContain(spento);
  });

  test("una seconda chiamata per la stessa serata non dà nessuno; un'altra serata sì", async () => {
    const prima = await nuovaSerata();
    const seconda = await nuovaSerata();
    const u = await creaUtente(emailUnica("promemoria-una-volta"));
    expect((await promemoria(prima)).some((d) => d.utente_id === u)).toBe(true);
    expect(await promemoria(prima)).toEqual([]);
    expect((await promemoria(seconda)).some((d) => d.utente_id === u)).toBe(true);
  });

  test("annullare rimette in coda solo chi non ha ricevuto l'email", async () => {
    const serata = await nuovaSerata();
    const fallito = await creaUtente(emailUnica("promemoria-fallito"));
    await promemoria(serata);
    await come("service_role", null, (q) => q("select public.annulla_prenotazione_promemoria($1, $2::uuid[])", [serata, [fallito]]));
    const dopo = await promemoria(serata);
    expect(dopo.map((d) => d.utente_id)).toEqual([fallito]);
  });

  test("solo il backend; tabella chiusa; cancellare l'account cancella le tracce", async () => {
    const serata = await nuovaSerata();
    const u = await creaUtente(emailUnica("promemoria-porta"));
    await expect(come("authenticated", u, (q) => q("select * from public.prenota_destinatari_promemoria($1, null)", [serata])))
      .rejects.toThrow(/permission denied/);
    await expect(come("authenticated", u, (q) => q("select * from public.promemoria_voto_inviati"))).rejects.toThrow(/permission denied/);
    await promemoria(serata);
    await come("service_role", null, (q) => q("select public.cancella_mio_account($1)", [u]));
    expect(await admin("select 1 from public.promemoria_voto_inviati where utente_id = $1", [u])).toHaveLength(0);
  });
});
