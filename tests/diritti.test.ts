import { describe, expect, test } from "vitest";
import { validaNomePubblico } from "@/lib/nome-pubblico";
import { aggiungiGiorni } from "@/lib/dates";
import { admin, come, creaUtente, emailUnica } from "./setup/db";

let giorno = 0;
async function nuovaSerata() {
  giorno += 1;
  const [r] = await admin<{ id: string }>(
    "insert into public.serate (data, votabile) values ($1, true) returning id", [aggiungiGiorni("2070-01-01", giorno)]);
  return r.id;
}
const film = (titolo: string, stato: string, proponente: string, mostraNome = false) =>
  admin<{ id: string }>(
    `insert into public.film (titolo, anno, paese, motivazione, categoria, stato, proposto_da, mostra_nome)
     values ($1, 2004, 'Italia', 'prova', 'mondo', $2, $3, $4) returning id`,
    [titolo, stato, proponente, mostraNome]).then((r) => r[0].id);
const cancella = (utente: string) =>
  come("service_role", null, (q) => q("select public.cancella_mio_account($1)", [utente]));

describe("cancellare il proprio account", () => {
  test("non lascia righe con l'id dell'utente in nessuna tabella", async () => {
    const u = await creaUtente(emailUnica("addio"));
    const serata = await nuovaSerata();
    const [{ id: f }] = await admin<{ id: string }>("select id from public.film where stato = 'approvato' limit 1");
    await admin("insert into public.voti_serata (utente_id, serata_id, film_id) values ($1,$2,$3)", [u, serata, f]);
    await admin("insert into public.presenze (utente_id, serata_id) values ($1,$2)", [u, serata]);
    await admin("insert into public.valutazioni (utente_id, serata_id, film_id, voto) values ($1,$2,$3,7)", [u, serata, f]);
    await admin("insert into public.tentativi_codice (utente_id, tentato_il) values ($1, now())", [u]);
    await film("Mia in attesa", "in_attesa", u);

    await cancella(u);

    for (const [tabella, colonna] of [
      ["auth.users", "id"], ["public.utenti", "id"], ["public.voti_serata", "utente_id"],
      ["public.presenze", "utente_id"], ["public.valutazioni", "utente_id"],
      ["public.tentativi_codice", "utente_id"], ["public.film", "proposto_da"],
    ]) {
      expect(await admin(`select 1 from ${tabella} where ${colonna} = $1`, [u]), tabella).toHaveLength(0);
    }
  });

  test("le proposte approvate restano senza proponente; quelle non approvate e senza voti spariscono", async () => {
    const u = await creaUtente(emailUnica("proposte"));
    await film("Resta approvata", "approvato", u, true);
    await film("Sparisce in attesa", "in_attesa", u);
    await film("Sparisce rifiutata", "rifiutato", u);
    await cancella(u);

    const [resta] = await admin<{ proposto_da: string | null; mostra_nome: boolean }>(
      "select proposto_da, mostra_nome from public.film where titolo = 'Resta approvata'");
    expect(resta).toEqual({ proposto_da: null, mostra_nome: true });
    expect(await admin("select 1 from public.film where titolo in ('Sparisce in attesa','Sparisce rifiutata')")).toHaveLength(0);
    const [pubblico] = await admin<{ nome_proponente: string | null }>(
      "select nome_proponente from public.film_pubblici where titolo = 'Resta approvata'");
    expect(pubblico.nome_proponente).toBeNull();
  });

  test("un film con voti di altri non si cancella, nemmeno se ritirato: perde solo il proponente", async () => {
    const u = await creaUtente(emailUnica("ritirato"));
    const altro = await creaUtente(emailUnica("votante"));
    const serata = await nuovaSerata();
    const f = await film("Ritirato con voti", "ritirato", u);
    await admin("insert into public.voti_serata (utente_id, serata_id, film_id) values ($1,$2,$3)", [altro, serata, f]);
    await cancella(u);
    const [r] = await admin<{ proposto_da: string | null }>("select proposto_da from public.film where id = $1", [f]);
    expect(r.proposto_da).toBeNull();
    expect(await admin("select 1 from public.voti_serata where utente_id = $1", [altro])).toHaveLength(1);
  });

  test("solo il backend può chiamarla; una persona non può cancellarne un'altra", async () => {
    const u = await creaUtente(emailUnica("a"));
    const v = await creaUtente(emailUnica("b"));
    await expect(come("authenticated", u, (q) => q("select public.cancella_mio_account($1)", [v]))).rejects.toThrow(/permission denied/);
    expect(await admin("select 1 from auth.users where id = $1", [v])).toHaveLength(1);
  });

  test("un utente inesistente dà non_trovato", async () => {
    await expect(cancella("00000000-0000-0000-0000-000000000000")).rejects.toThrow(/non_trovato/);
  });
});

describe("nome pubblico", () => {
  test("il nome del proponente compare in film_pubblici solo con mostra_nome e un nome impostato", async () => {
    const u = await creaUtente(emailUnica("nome"));
    const conNome = await film("Nome mostrato", "approvato", u, true);
    const senzaFlag = await film("Nome nascosto", "approvato", u, false);
    const cerca = async (id: string) =>
      (await admin<{ n: string | null }>("select nome_proponente as n from public.film_pubblici where id = $1", [id]))[0].n;

    expect(await cerca(conNome)).toBeNull(); // nessun nome pubblico ancora
    await come("authenticated", u, (q) => q("update public.utenti set nome_pubblico = 'Chiara' where id = $1", [u]));
    expect(await cerca(conNome)).toBe("Chiara");
    expect(await cerca(senzaFlag)).toBeNull();
    await come("authenticated", u, (q) => q("update public.utenti set nome_pubblico = null where id = $1", [u]));
    expect(await cerca(conNome)).toBeNull();
  });

  test("una persona modifica solo il proprio nome", async () => {
    const u = await creaUtente(emailUnica("mio"));
    const v = await creaUtente(emailUnica("suo"));
    const righe = await come("authenticated", u, (q) =>
      q("update public.utenti set nome_pubblico = 'Intruso' where id = $1 returning id", [v]));
    expect(righe).toHaveLength(0);
    expect((await admin<{ nome_pubblico: string | null }>("select nome_pubblico from public.utenti where id = $1", [v]))[0].nome_pubblico).toBeNull();
  });

  test("la persona può cambiare la propria lingua, e solo tra le quattro", async () => {
    const u = await creaUtente(emailUnica("lingua"));
    await come("authenticated", u, (q) => q("update public.utenti set lingua = 'fr' where id = $1", [u]));
    expect((await admin<{ lingua: string }>("select lingua::text from public.utenti where id = $1", [u]))[0].lingua).toBe("fr");
    await expect(come("authenticated", u, (q) => q("update public.utenti set lingua = 'de' where id = $1", [u]))).rejects.toThrow();
  });
});

describe("validaNomePubblico", () => {
  test("ripulisce gli spazi e accetta nomi normali", () => {
    expect(validaNomePubblico("  Maria   Rosa ")).toEqual({ ok: true, nome: "Maria Rosa" });
    expect(validaNomePubblico("Zoë 🙂")).toEqual({ ok: true, nome: "Zoë 🙂" });
  });

  test("vuoto o solo spazi vuol dire togliere il nome", () => {
    expect(validaNomePubblico("")).toEqual({ ok: true, nome: null });
    expect(validaNomePubblico("   ")).toEqual({ ok: true, nome: null });
    expect(validaNomePubblico(null)).toEqual({ ok: true, nome: null });
  });

  test("bordo: 40 caratteri sì, 41 no", () => {
    expect(validaNomePubblico("x".repeat(40)).ok).toBe(true);
    expect(validaNomePubblico("x".repeat(41)).ok).toBe(false);
  });

  test.each(["scrivimi@esempio.org", "http://esempio.org", "www.esempio.org", "riga\ndue", "tab\tulazione"])(
    "rifiuta %j: indirizzi, link e caratteri di controllo",
    (nome) => {
      expect(validaNomePubblico(nome).ok).toBe(false);
    },
  );
});
