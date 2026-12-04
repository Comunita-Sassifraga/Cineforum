import { describe, expect, test } from "vitest";
import { aggiungiGiorni } from "@/lib/dates";
import { admin, come, creaUtente, emailUnica } from "./setup/db";

const MESI = 24;

/** Una persona il cui ultimo accesso risale all'intervallo dato (es. '25 months'). */
async function utenteConAccesso(intervallo: string, prefisso = "persona"): Promise<string> {
  const id = await creaUtente(emailUnica(prefisso));
  await admin("update public.utenti set ultimo_accesso = now() - $2::interval where id = $1", [id, intervallo]);
  return id;
}
const esiste = async (id: string) =>
  (await admin("select 1 from public.utenti where id = $1", [id])).length +
  (await admin("select 1 from auth.users where id = $1", [id])).length;
const pulisci = (mesi: number) =>
  come("service_role", null, (q) => q<{ n: number }>("select public.pulisci_account_inattivi($1) as n", [mesi]));

let giorno = 0;
async function nuovaSerata() {
  giorno += 1;
  const [r] = await admin<{ id: string }>(
    "insert into public.serate (data, votabile) values ($1, true) returning id",
    [aggiungiGiorni("2071-01-01", giorno)],
  );
  return r.id;
}

describe("segna_attivita: l'ultimo accesso segue chi resta collegato", () => {
  test("aggiorna l'ultimo accesso se è più vecchio di un giorno", async () => {
    const u = await utenteConAccesso("40 days");
    await come("authenticated", u, (q) => q("select public.segna_attivita()"));
    const [r] = await admin<{ recente: boolean }>(
      "select ultimo_accesso > now() - interval '1 minute' as recente from public.utenti where id = $1", [u]);
    expect(r.recente).toBe(true);
  });

  test("non riscrive la riga se l'ultimo accesso è di poche ore fa", async () => {
    const u = await utenteConAccesso("3 hours");
    const [prima] = await admin<{ t: string }>("select ultimo_accesso::text as t from public.utenti where id = $1", [u]);
    await come("authenticated", u, (q) => q("select public.segna_attivita()"));
    const [dopo] = await admin<{ t: string }>("select ultimo_accesso::text as t from public.utenti where id = $1", [u]);
    expect(dopo.t).toBe(prima.t);
  });

  test("tocca solo la riga di chi la chiama", async () => {
    const io = await utenteConAccesso("40 days", "io");
    const altro = await utenteConAccesso("40 days", "altro");
    await come("authenticated", io, (q) => q("select public.segna_attivita()"));
    const [r] = await admin<{ vecchio: boolean }>(
      "select ultimo_accesso < now() - interval '30 days' as vecchio from public.utenti where id = $1", [altro]);
    expect(r.vecchio).toBe(true);
  });

  test("chi non ha fatto l'accesso non la può chiamare", async () => {
    await expect(come("anon", null, (q) => q("select public.segna_attivita()"))).rejects.toThrow(/permission denied/);
  });
});

describe("pulisci_account_inattivi", () => {
  test("cancella chi non accede da più di 24 mesi, con tutti i suoi dati", async () => {
    const vecchio = await utenteConAccesso("25 months", "vecchio");
    const serata = await nuovaSerata();
    const [{ id: f }] = await admin<{ id: string }>("select id from public.film where stato = 'approvato' limit 1");
    await admin("insert into public.voti_serata (utente_id, serata_id, film_id) values ($1,$2,$3)", [vecchio, serata, f]);
    await admin("insert into public.presenze (utente_id, serata_id) values ($1,$2)", [vecchio, serata]);

    const [{ n }] = await pulisci(MESI);

    expect(Number(n)).toBeGreaterThanOrEqual(1);
    expect(await esiste(vecchio)).toBe(0);
    expect(await admin("select 1 from public.voti_serata where utente_id = $1", [vecchio])).toHaveLength(0);
    expect(await admin("select 1 from public.presenze where utente_id = $1", [vecchio])).toHaveLength(0);
  });

  test("lascia chi ha avuto accesso entro i 24 mesi", async () => {
    const recente = await utenteConAccesso("23 months", "recente");
    const oggi = await utenteConAccesso("0 days", "oggi");
    await pulisci(MESI);
    expect(await esiste(recente)).toBe(2);
    expect(await esiste(oggi)).toBe(2);
  });

  test("non cancella un amministratore, anche se inattivo", async () => {
    const amministratore = await utenteConAccesso("40 months", "amministratore");
    await admin("insert into public.amministratori (utente_id) values ($1)", [amministratore]);
    await pulisci(MESI);
    expect(await esiste(amministratore)).toBe(2);
  });

  test("tratta le proposte come la cancellazione dell'account: le approvate restano senza proponente", async () => {
    const vecchio = await utenteConAccesso("30 months", "proponente");
    await admin(
      `insert into public.film (titolo, anno, paese, motivazione, categoria, stato, proposto_da)
       values ('Approvata di un inattivo', 2004, 'Italia', 'prova', 'mondo', 'approvato', $1)`, [vecchio]);
    await admin(
      `insert into public.film (titolo, anno, paese, motivazione, categoria, stato, proposto_da)
       values ('In attesa di un inattivo', 2004, 'Italia', 'prova', 'mondo', 'in_attesa', $1)`, [vecchio]);
    await pulisci(MESI);
    const [resta] = await admin<{ proposto_da: string | null }>(
      "select proposto_da from public.film where titolo = 'Approvata di un inattivo'");
    expect(resta.proposto_da).toBeNull();
    expect(await admin("select 1 from public.film where titolo = 'In attesa di un inattivo'")).toHaveLength(0);
  });

  test("rifiuta un periodo sotto i 6 mesi, per non cancellare tutti per un errore di scrittura", async () => {
    const attivo = await utenteConAccesso("2 months", "attivo");
    await expect(pulisci(1)).rejects.toThrow(/periodo_troppo_breve/);
    await expect(pulisci(0)).rejects.toThrow(/periodo_troppo_breve/);
    expect(await esiste(attivo)).toBe(2);
  });

  test("solo il backend la può chiamare", async () => {
    const u = await utenteConAccesso("0 days");
    await expect(come("authenticated", u, (q) => q("select public.pulisci_account_inattivi(24)"))).rejects.toThrow(
      /permission denied/);
    await expect(come("anon", null, (q) => q("select public.pulisci_account_inattivi(24)"))).rejects.toThrow(
      /permission denied/);
  });
});

describe("miei_dati: la persona scarica ciò che il sito sa di lei", () => {
  type Dati = {
    profilo: { email: string; nome_pubblico: string | null; mostra_nome_pubblico: boolean; lingua: string };
    voti: { serata: string; film: string }[];
    presenze: { serata: string }[];
    valutazioni: { serata: string; film: string; voto: number }[];
    proposte: { titolo: string; stato: string }[];
  };
  const leggi = (utente: string) =>
    come("authenticated", utente, (q) => q<{ d: Dati }>("select public.miei_dati() as d")).then((r) => r[0].d);

  test("contiene profilo, voti, presenze, valutazioni e proposte della persona", async () => {
    const email = emailUnica("dati");
    const u = await creaUtente(email);
    await admin("update public.utenti set nome_pubblico = 'Marta', mostra_nome_pubblico = true where id = $1", [u]);
    const serata = await nuovaSerata();
    const [{ id: f, titolo }] = await admin<{ id: string; titolo: string }>(
      "select id, titolo from public.film where stato = 'approvato' limit 1");
    await admin("insert into public.voti_serata (utente_id, serata_id, film_id) values ($1,$2,$3)", [u, serata, f]);
    await admin("insert into public.presenze (utente_id, serata_id) values ($1,$2)", [u, serata]);
    await admin("insert into public.valutazioni (utente_id, serata_id, film_id, voto) values ($1,$2,$3,8)", [u, serata, f]);
    await admin(
      `insert into public.film (titolo, anno, paese, motivazione, categoria, stato, proposto_da)
       values ('La mia proposta', 2004, 'Italia', 'prova', 'mondo', 'in_attesa', $1)`, [u]);

    const d = await leggi(u);

    expect(d.profilo).toMatchObject({ email, nome_pubblico: "Marta", mostra_nome_pubblico: true, lingua: "it" });
    expect(d.voti).toEqual([expect.objectContaining({ film: titolo })]);
    expect(d.presenze).toHaveLength(1);
    expect(d.valutazioni).toEqual([expect.objectContaining({ film: titolo, voto: 8 })]);
    expect(d.proposte).toEqual([expect.objectContaining({ titolo: "La mia proposta", stato: "in_attesa" })]);
  });

  test("non contiene i dati di nessun altro", async () => {
    const io = await creaUtente(emailUnica("io"));
    const altroEmail = emailUnica("altro");
    const altro = await creaUtente(altroEmail);
    const serata = await nuovaSerata();
    const [{ id: f }] = await admin<{ id: string }>("select id from public.film where stato = 'approvato' limit 1");
    await admin("insert into public.voti_serata (utente_id, serata_id, film_id) values ($1,$2,$3)", [altro, serata, f]);
    await admin("insert into public.presenze (utente_id, serata_id) values ($1,$2)", [altro, serata]);

    const d = await leggi(io);

    expect(d.voti).toEqual([]);
    expect(d.presenze).toEqual([]);
    expect(JSON.stringify(d)).not.toContain(altroEmail);
  });

  test("non espone identificativi interni né dati tecnici di sicurezza", async () => {
    const u = await creaUtente(emailUnica("tecnici"));
    await admin("insert into public.tentativi_codice (utente_id, tentato_il) values ($1, now())", [u]);
    const testo = JSON.stringify(await leggi(u));
    expect(testo).not.toContain(u);
    expect(testo).not.toContain("tentativi");
  });

  test("chi non ha fatto l'accesso non la può chiamare", async () => {
    await expect(come("anon", null, (q) => q("select public.miei_dati()"))).rejects.toThrow(/permission denied/);
  });
});
