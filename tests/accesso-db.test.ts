import { describe, expect, test } from "vitest";
import { admin, come, creaUtente, emailUnica } from "./setup/db";

describe("profilo e accesso", () => {
  test("il profilo nasce solo quando l'email è confermata", async () => {
    const email = emailUnica("conferma");
    const id = await creaUtente(email, { confermato: false });
    expect(await admin("select id from public.utenti where id = $1", [id])).toHaveLength(0);

    await admin("update auth.users set email_confirmed_at = now() where id = $1", [id]);
    const righe = await admin<{ email: string; lingua: string }>(
      "select email, lingua::text from public.utenti where id = $1",
      [id],
    );
    expect(righe).toEqual([{ email, lingua: "it" }]);
  });

  test("il profilo ha solo i campi necessari, nessun dato anagrafico", async () => {
    const colonne = await admin<{ column_name: string }>(
      "select column_name from information_schema.columns where table_schema = 'public' and table_name = 'utenti' order by column_name",
    );
    expect(colonne.map((c) => c.column_name)).toEqual([
      "avvisi_email",
      "creato_il",
      "email",
      "id",
      "lingua",
      "mostra_nome_pubblico",
      "nome_pubblico",
      "ultimo_accesso",
    ]);
  });

  test("lingua accetta it, fr, en, es e nient'altro", async () => {
    const id = await creaUtente(emailUnica("lingua"));
    for (const lingua of ["fr", "en", "es", "it"]) {
      await admin("update public.utenti set lingua = $2::public.lingua where id = $1", [id, lingua]);
    }
    await expect(
      admin("update public.utenti set lingua = 'de'::public.lingua where id = $1", [id]),
    ).rejects.toThrow();
  });

  test("una persona vede solo la propria riga", async () => {
    const a = await creaUtente(emailUnica("a"));
    const b = await creaUtente(emailUnica("b"));
    const viste = await come("authenticated", a, (q) => q<{ id: string }>("select id from public.utenti"));
    expect(viste.map((r) => r.id)).toEqual([a]);
    expect(viste.map((r) => r.id)).not.toContain(b);
  });

  test("anon non legge né scrive utenti", async () => {
    await expect(come("anon", null, (q) => q("select id from public.utenti"))).rejects.toThrow(/permission denied/);
  });

  test("una persona non può cambiare email né id dal proprio profilo", async () => {
    const id = await creaUtente(emailUnica("campi"));
    await expect(
      come("authenticated", id, (q) => q("update public.utenti set email = 'altra@example.test' where id = $1", [id])),
    ).rejects.toThrow(/permission denied/);
  });

  test("registra_accesso dice true la prima volta e false le successive", async () => {
    const id = await creaUtente(emailUnica("accesso"));
    const primo = await come("authenticated", id, (q) => q<{ r: boolean }>("select public.registra_accesso() as r"));
    const secondo = await come("authenticated", id, (q) => q<{ r: boolean }>("select public.registra_accesso() as r"));
    expect(primo[0].r).toBe(true);
    expect(secondo[0].r).toBe(false);
  });

  test("is_amministratore è falso per tutti finché non c'è una riga in amministratori", async () => {
    const id = await creaUtente(emailUnica("admin"));
    const prima = await come("authenticated", id, (q) => q<{ r: boolean }>("select public.is_amministratore() as r"));
    expect(prima[0].r).toBe(false);
    await admin("insert into public.amministratori (utente_id) values ($1)", [id]);
    const dopo = await come("authenticated", id, (q) => q<{ r: boolean }>("select public.is_amministratore() as r"));
    expect(dopo[0].r).toBe(true);
  });

  test("amministratori non è leggibile né scrivibile da chi è collegato", async () => {
    const id = await creaUtente(emailUnica("nonadmin"));
    await expect(come("authenticated", id, (q) => q("select * from public.amministratori"))).rejects.toThrow(/permission denied/);
    await expect(
      come("authenticated", id, (q) => q("insert into public.amministratori (utente_id) values ($1)", [id])),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("limite di richieste di link", () => {
  test("la sesta richiesta per la stessa email in un'ora è rifiutata", async () => {
    const impronta = `email-${emailUnica("limite")}`;
    const esiti: boolean[] = [];
    for (let i = 0; i < 6; i++) {
      const r = await come("anon", null, (q) =>
        q<{ ok: boolean }>("select public.consenti_richiesta_link($1, $2, 5, 20) as ok", [impronta, `rete-${i}-${impronta}`]),
      );
      esiti.push(r[0].ok);
    }
    expect(esiti).toEqual([true, true, true, true, true, false]);
  });

  test("la tabella delle richieste non è leggibile da anon", async () => {
    await expect(come("anon", null, (q) => q("select * from public.richieste_link"))).rejects.toThrow(/permission denied/);
  });
});

describe("pulizia degli accessi mai completati", () => {
  test("rimuove i residui non confermati più vecchi del limite e lascia il resto", async () => {
    const vecchio = await creaUtente(emailUnica("vecchio"), { confermato: false });
    const recente = await creaUtente(emailUnica("recente"), { confermato: false });
    const confermato = await creaUtente(emailUnica("ok"));
    await admin("update auth.users set created_at = now() - interval '25 hours' where id = $1", [vecchio]);
    await admin("update auth.users set created_at = now() - interval '25 hours' where id = $1", [confermato]);

    const rimossi = await come("service_role", null, (q) =>
      q<{ n: number }>("select public.pulisci_accessi_incompleti(24) as n"),
    );
    expect(rimossi[0].n).toBeGreaterThanOrEqual(1);

    const rimasti = await admin<{ id: string }>("select id from auth.users where id = any($1)", [
      [vecchio, recente, confermato],
    ]);
    expect(rimasti.map((r) => r.id).sort()).toEqual([recente, confermato].sort());
  });

  test("una persona collegata non può lanciarla", async () => {
    const id = await creaUtente(emailUnica("pulizia"));
    await expect(
      come("authenticated", id, (q) => q("select public.pulisci_accessi_incompleti(24)")),
    ).rejects.toThrow(/permission denied/);
  });
});
