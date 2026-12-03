import { describe, expect, test } from "vitest";
import { MAX_TENTATIVI_CODICE_ORA } from "@/config/limits";
import { finestraCodice } from "@/lib/calendario";
import { aggiungiGiorni } from "@/lib/dates";
import { admin, come, creaUtente, emailUnica } from "./setup/db";

let giorno = 0;
/** Una serata nuova, in una data che nessun altro test usa. */
async function nuovaSerata(ora: string | null = "21:00") {
  giorno += 1;
  const data = aggiungiGiorni("2040-01-01", giorno);
  const [r] = await admin<{ id: string }>(
    "insert into public.serate (data, ora_inizio, votabile) values ($1, $2, false) returning id",
    [data, ora],
  );
  return { id: r.id, data, ora };
}
async function creaAmministratore() {
  const id = await creaUtente(emailUnica("amm"));
  await admin("insert into public.amministratori (utente_id) values ($1)", [id]);
  return id;
}
const genera = (amm: string, serata: string) =>
  come("service_role", null, (q) => q<{ c: string }>("select public.genera_codice_presenza($1,$2) as c", [amm, serata])).then((r) => r[0].c);
const inserisci = (utente: string, serata: string, codice: string, adesso: Date) =>
  come("service_role", null, (q) =>
    q<{ e: string }>("select public.inserisci_codice($1,$2,$3,$4) as e", [utente, serata, codice, adesso.toISOString()]),
  ).then((r) => r[0].e);
const presente = async (utente: string, serata: string) =>
  (await admin("select 1 from public.presenze where utente_id = $1 and serata_id = $2", [utente, serata])).length === 1;

describe("codice di presenza", () => {
  test("il codice ha 6 caratteri maiuscoli senza 0 O 1 I L e si riusa se esiste già", async () => {
    const amm = await creaAmministratore();
    const s = await nuovaSerata();
    const codice = await genera(amm, s.id);
    expect(codice).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
    expect(await genera(amm, s.id)).toBe(codice);
  });

  test("un non amministratore non può generare il codice", async () => {
    const s = await nuovaSerata();
    const u = await creaUtente(emailUnica("intruso"));
    await expect(genera(u, s.id)).rejects.toThrow(/non_autorizzato/);
    expect(await admin("select 1 from public.codici_presenza where serata_id = $1", [s.id])).toHaveLength(0);
  });

  test("una serata inesistente non ha codice", async () => {
    const amm = await creaAmministratore();
    await expect(genera(amm, "00000000-0000-0000-0000-000000000000")).rejects.toThrow(/non_trovato/);
  });

  test("le persone non possono chiamare le funzioni di presenza", async () => {
    const s = await nuovaSerata();
    const u = await creaUtente(emailUnica("diretto"));
    await expect(
      come("authenticated", u, (q) => q("select public.inserisci_codice($1,$1,'AAAAAA',now())", [u])),
    ).rejects.toThrow(/permission denied/);
    await expect(
      come("authenticated", u, (q) => q("select public.genera_codice_presenza($1,$2)", [u, s.id])),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("inserire il codice", () => {
  test("il codice giusto nella finestra crea la presenza (anche in minuscolo e con spazi)", async () => {
    const amm = await creaAmministratore();
    const s = await nuovaSerata();
    const codice = await genera(amm, s.id);
    const { da } = finestraCodice(s.data, s.ora);
    const u = await creaUtente(emailUnica("presente"));
    expect(await inserisci(u, s.id, ` ${codice.toLowerCase()} `, da)).toBe("ok");
    expect(await presente(u, s.id)).toBe(true);
    expect(await inserisci(u, s.id, codice, da)).toBe("ok");
  });

  test("il codice di un'altra serata è codice_errato", async () => {
    const amm = await creaAmministratore();
    const s1 = await nuovaSerata();
    const s2 = await nuovaSerata();
    const c1 = await genera(amm, s1.id);
    await genera(amm, s2.id);
    const { da } = finestraCodice(s2.data, s2.ora);
    const u = await creaUtente(emailUnica("altra"));
    expect(await inserisci(u, s2.id, c1, da)).toBe("codice_errato");
    expect(await presente(u, s2.id)).toBe(false);
  });

  test("una serata senza codice dà codice_errato", async () => {
    const s = await nuovaSerata();
    const u = await creaUtente(emailUnica("senza"));
    expect(await inserisci(u, s.id, "ABCDEF", finestraCodice(s.data, s.ora).da)).toBe("codice_errato");
  });

  test("dopo la fine del giorno è fuori_orario, all'ultimo millisecondo è ancora valido", async () => {
    const amm = await creaAmministratore();
    const s = await nuovaSerata();
    const codice = await genera(amm, s.id);
    const { a } = finestraCodice(s.data, s.ora);
    const tardi = await creaUtente(emailUnica("tardi"));
    expect(await inserisci(tardi, s.id, codice, new Date(a.getTime() + 1))).toBe("fuori_orario");
    expect(await presente(tardi, s.id)).toBe(false);
    const ultimo = await creaUtente(emailUnica("ultimo"));
    expect(await inserisci(ultimo, s.id, codice, a)).toBe("ok");
  });

  test("prima dell'ora d'inizio è fuori_orario, all'ora d'inizio è valido", async () => {
    const amm = await creaAmministratore();
    const s = await nuovaSerata("21:00");
    const codice = await genera(amm, s.id);
    const { da } = finestraCodice(s.data, s.ora);
    const presto = await creaUtente(emailUnica("presto"));
    expect(await inserisci(presto, s.id, codice, new Date(da.getTime() - 1))).toBe("fuori_orario");
    const puntuale = await creaUtente(emailUnica("puntuale"));
    expect(await inserisci(puntuale, s.id, codice, da)).toBe("ok");
  });

  test("senza ora d'inizio la finestra si apre alla mezzanotte di Roma", async () => {
    const amm = await creaAmministratore();
    const s = await nuovaSerata(null);
    const codice = await genera(amm, s.id);
    const { da } = finestraCodice(s.data, null);
    const u = await creaUtente(emailUnica("tuttogiorno"));
    expect(await inserisci(u, s.id, codice, new Date(da.getTime() - 1))).toBe("fuori_orario");
    expect(await inserisci(u, s.id, codice, da)).toBe("ok");
  });

  test("oltre il limite di tentativi sbagliati nella stessa ora è troppi_tentativi anche con il codice giusto", async () => {
    const amm = await creaAmministratore();
    const s = await nuovaSerata();
    const codice = await genera(amm, s.id);
    const { da } = finestraCodice(s.data, s.ora);
    const u = await creaUtente(emailUnica("forzatura"));
    for (let i = 0; i < MAX_TENTATIVI_CODICE_ORA; i++) {
      expect(await inserisci(u, s.id, "AAAAAA".replace(/A/g, i % 2 ? "B" : "C"), da), `tentativo ${i + 1}`).toBe("codice_errato");
    }
    expect(await inserisci(u, s.id, codice, da)).toBe("troppi_tentativi");
    expect(await presente(u, s.id)).toBe(false);
    // Un'ora dopo si può riprovare.
    expect(await inserisci(u, s.id, codice, new Date(da.getTime() + 61 * 60 * 1000))).toBe("ok");
  });

  test("il limite è per persona: gli altri non sono bloccati", async () => {
    const amm = await creaAmministratore();
    const s = await nuovaSerata();
    const codice = await genera(amm, s.id);
    const { da } = finestraCodice(s.data, s.ora);
    const cattivo = await creaUtente(emailUnica("cattivo"));
    for (let i = 0; i < MAX_TENTATIVI_CODICE_ORA; i++) await inserisci(cattivo, s.id, "ZZZZZZ", da);
    const buono = await creaUtente(emailUnica("buono"));
    expect(await inserisci(buono, s.id, codice, da)).toBe("ok");
  });
});
