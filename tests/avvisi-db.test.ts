import { describe, expect, test } from "vitest";
import { ORA_INIZIO_SERATA } from "@/config/limits";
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
