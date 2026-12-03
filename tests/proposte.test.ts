import { describe, expect, test } from "vitest";
import { MAX_PROPOSTE_PER_PERSONA } from "@/config/cineforum";
import { validaProposta, type PropostaIn } from "@/lib/film-validazione";
import { admin, come, creaUtente, emailUnica } from "./setup/db";

const VALIDA: PropostaIn = {
  titolo: "Film di prova",
  anno: 2010,
  paese: "Italia",
  motivazione: "Perché sì.",
  categoria: "mondo",
  mostraNome: false,
};

describe("validaProposta", () => {
  test("una proposta valida passa, con i testi ripuliti dagli spazi", () => {
    const r = validaProposta({ ...VALIDA, titolo: "  Film  ", link: "https://esempio.org/film" });
    expect(r).toEqual({ ok: true, valore: { ...VALIDA, titolo: "Film", link: "https://esempio.org/film" } });
  });

  test.each([
    ["titolo", { titolo: "" }],
    ["titolo", { titolo: "x".repeat(121) }],
    ["anno", { anno: 1894 }],
    ["anno", { anno: 2028 }],
    ["anno", { anno: 2010.5 }],
    ["paese", { paese: "   " }],
    ["motivazione", { motivazione: "" }],
    ["motivazione", { motivazione: "x".repeat(501) }],
    ["categoria", { categoria: "commedia" as never }],
    ["link", { link: "javascript:alert(1)" }],
    ["link", { link: "ftp://esempio.org" }],
  ])("campo non valido → errore con il suo nome (%s)", (campo, modifica) => {
    const r = validaProposta({ ...VALIDA, ...modifica });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errori)).toEqual([campo]);
  });

  test("i bordi validi passano: titolo 120, anno 1895 e 2027, motivazione 500, link http", () => {
    for (const modifica of [
      { titolo: "x".repeat(120) },
      { anno: 1895 },
      { anno: 2027 },
      { motivazione: "x".repeat(500) },
      { link: "http://esempio.org" },
    ]) {
      expect(validaProposta({ ...VALIDA, ...modifica }).ok).toBe(true);
    }
  });

  test("più campi sbagliati producono più errori", () => {
    const r = validaProposta({ ...VALIDA, titolo: "", paese: "" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errori).sort()).toEqual(["paese", "titolo"]);
  });
});

async function proponi(utente: string, titolo: string, extra: Partial<PropostaIn> = {}) {
  const p = { ...VALIDA, titolo, ...extra };
  return come("authenticated", utente, (q) =>
    q<{ id: string }>("select public.proponi_film($1,$2,$3,$4,$5,$6,$7) as id", [
      p.titolo, p.anno, p.paese, p.motivazione, p.categoria, p.link ?? null, p.mostraNome,
    ]),
  );
}

async function conStato(titolo: string) {
  const [r] = await admin<{ id: string; stato: string }>("select id, stato from public.film where titolo = $1", [titolo]);
  return r;
}
const inPubblici = async (titolo: string) =>
  (await admin("select 1 from public.film_pubblici where titolo = $1", [titolo])).length === 1;

describe("proposte e limite", () => {
  test("la proposta oltre il limite della stessa persona è rifiutata con motivo limite", async () => {
    const id = await creaUtente(emailUnica("limite"));
    for (let i = 1; i <= MAX_PROPOSTE_PER_PERSONA; i++) await proponi(id, `Limite ${id} ${i}`);
    await expect(proponi(id, `Limite ${id} extra`)).rejects.toThrow(/limite/);
  });

  test("le proposte rifiutate contano nel limite", async () => {
    const id = await creaUtente(emailUnica("rifiutate"));
    const amm = await creaUtente(emailUnica("amm"));
    await admin("insert into public.amministratori (utente_id) values ($1)", [amm]);
    for (let i = 1; i <= MAX_PROPOSTE_PER_PERSONA; i++) {
      const titolo = `Rifiutata ${id} ${i}`;
      await proponi(id, titolo);
      const { id: filmId } = await conStato(titolo);
      await come("authenticated", amm, (q) => q("select public.decidi_film($1, 'rifiuta')", [filmId]));
    }
    await expect(proponi(id, `Rifiutata ${id} extra`)).rejects.toThrow(/limite/);
  });

  test("una proposta non valida è rifiutata dal database con motivo non_valido", async () => {
    const id = await creaUtente(emailUnica("nonvalida"));
    await expect(proponi(id, "", {})).rejects.toThrow(/non_valido/);
    await expect(proponi(id, "Anno strano", { anno: 1800 })).rejects.toThrow(/non_valido/);
    await expect(proponi(id, "Link strano", { link: "javascript:alert(1)" })).rejects.toThrow(/non_valido/);
  });

  test("senza accesso non si propone nulla", async () => {
    await expect(
      come("anon", null, (q) => q("select public.proponi_film('x',2000,'x','x','mondo',null,false)")),
    ).rejects.toThrow(/permission denied/);
  });

  test("una proposta nuova nasce in_attesa, non compare in film_pubblici e prende il successivo ordine", async () => {
    const id = await creaUtente(emailUnica("nuova"));
    const [{ max }] = await admin<{ max: number }>("select max(ordine_iniziale) as max from public.film");
    const titolo = `Nuova ${id}`;
    await proponi(id, titolo);
    const [r] = await admin<{ stato: string; proposto_da: string; ordine_iniziale: number }>(
      "select stato, proposto_da, ordine_iniziale from public.film where titolo = $1", [titolo]);
    expect(r.stato).toBe("in_attesa");
    expect(r.proposto_da).toBe(id);
    expect(r.ordine_iniziale).toBe(max + 1);
    expect(await inPubblici(titolo)).toBe(false);
  });
});

describe("moderazione", () => {
  test("approva la rende visibile, ritira la toglie", async () => {
    const id = await creaUtente(emailUnica("mod"));
    const amm = await creaUtente(emailUnica("amm"));
    await admin("insert into public.amministratori (utente_id) values ($1)", [amm]);
    const titolo = `Moderata ${id}`;
    await proponi(id, titolo);
    const { id: filmId } = await conStato(titolo);

    await come("authenticated", amm, (q) => q("select public.decidi_film($1, 'approva')", [filmId]));
    expect(await inPubblici(titolo)).toBe(true);
    await come("authenticated", amm, (q) => q("select public.decidi_film($1, 'ritira')", [filmId]));
    expect((await conStato(titolo)).stato).toBe("ritirato");
    expect(await inPubblici(titolo)).toBe(false);
  });

  test("un non amministratore non può decidere", async () => {
    const id = await creaUtente(emailUnica("intruso"));
    const titolo = `Intoccabile ${id}`;
    await proponi(id, titolo);
    const { id: filmId } = await conStato(titolo);
    await expect(
      come("authenticated", id, (q) => q("select public.decidi_film($1, 'approva')", [filmId])),
    ).rejects.toThrow(/non_autorizzato/);
    expect((await conStato(titolo)).stato).toBe("in_attesa");
  });

  test("una decisione sconosciuta o un film inesistente sono rifiutati", async () => {
    const amm = await creaUtente(emailUnica("amm"));
    await admin("insert into public.amministratori (utente_id) values ($1)", [amm]);
    const [{ id: filmId }] = await admin<{ id: string }>("select id from public.film limit 1");
    await expect(
      come("authenticated", amm, (q) => q("select public.decidi_film($1, 'cancella')", [filmId])),
    ).rejects.toThrow(/non_valido/);
    await expect(
      come("authenticated", amm, (q) =>
        q("select public.decidi_film('00000000-0000-0000-0000-000000000000', 'approva')"),
      ),
    ).rejects.toThrow(/non_trovato/);
  });
});
