import { describe, expect, test } from "vitest";
import { MAX_PROPOSTE_PER_PERSONA } from "@/config/cineforum";
import { validaProposta, type PropostaIn } from "@/lib/film-validazione";
import { admin, come, creaUtente, emailUnica } from "./setup/db";

/** Un testo di n parole. */
const parole = (n: number) => Array.from({ length: n }, () => "parola").join(" ");

const VALIDA: PropostaIn = {
  titolo: "Film di prova",
  anno: 2010,
  paese: "Italia",
  trama: "Una trama in breve.",
  tmdbId: 1234,
  mostraNome: false,
};

describe("validaProposta", () => {
  test("una proposta valida passa, con i testi ripuliti dagli spazi", () => {
    const r = validaProposta({ ...VALIDA, titolo: "  Film  ", paese: " Italia ", trama: "  Trama  " });
    expect(r).toEqual({ ok: true, valore: { ...VALIDA, titolo: "Film", paese: "Italia", trama: "Trama" } });
  });

  test("bastano titolo e anno: paese, trama e tmdbId sono facoltativi", () => {
    const r = validaProposta({ titolo: "Solo titolo", anno: 2001, mostraNome: false });
    expect(r).toEqual({ ok: true, valore: { titolo: "Solo titolo", anno: 2001, mostraNome: false } });
    const vuoti = validaProposta({ titolo: "Vuoti", anno: 2001, paese: "  ", trama: "", mostraNome: true });
    expect(vuoti).toEqual({ ok: true, valore: { titolo: "Vuoti", anno: 2001, mostraNome: true } });
  });

  test.each([
    ["titolo", { titolo: "" }],
    ["titolo", { titolo: "x".repeat(121) }],
    ["anno", { anno: 1894 }],
    ["anno", { anno: 2028 }],
    ["anno", { anno: 2010.5 }],
    ["paese", { paese: "x".repeat(81) }],
    ["trama", { trama: parole(51) }],
    ["tmdbId", { tmdbId: 0 }],
    ["tmdbId", { tmdbId: 1.5 }],
  ])("campo non valido → errore con il suo nome (%s)", (campo, modifica) => {
    const r = validaProposta({ ...VALIDA, ...modifica });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errori)).toEqual([campo]);
  });

  test("i bordi validi passano: titolo 120, anno 1895 e 2027, paese 80, trama 50 parole", () => {
    for (const modifica of [
      { titolo: "x".repeat(120) },
      { anno: 1895 },
      { anno: 2027 },
      { paese: "x".repeat(80) },
      { trama: parole(50) },
    ]) {
      expect(validaProposta({ ...VALIDA, ...modifica }).ok).toBe(true);
    }
  });

  test("più campi sbagliati producono più errori", () => {
    const r = validaProposta({ ...VALIDA, titolo: "", anno: 1 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errori).sort()).toEqual(["anno", "titolo"]);
  });
});

let prossimoTmdb = 900_000;
async function proponi(utente: string, titolo: string, extra: Partial<PropostaIn> = {}) {
  const p = { ...VALIDA, tmdbId: ++prossimoTmdb, titolo, ...extra };
  return come("authenticated", utente, (q) =>
    q<{ id: string }>("select public.proponi_film($1,$2,$3,$4,$5,$6) as id", [
      p.titolo, p.anno, p.paese ?? null, p.trama ?? null, p.tmdbId ?? null, p.mostraNome,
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
    await expect(proponi(id, "Trama lunga", { trama: parole(51) })).rejects.toThrow(/non_valido/);
    await expect(proponi(id, "Trama al limite", { trama: parole(50) })).resolves.toBeTruthy();
  });

  test("senza accesso non si propone nulla", async () => {
    await expect(
      come("anon", null, (q) => q("select public.proponi_film('x',2000,null,null,null,false)")),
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

describe("proposte da TMDB", () => {
  test("bastano titolo e anno: nascono senza paese, trama e categoria, con l'id di TMDB", async () => {
    const id = await creaUtente(emailUnica("minima"));
    const titolo = `Minima ${id}`;
    await come("authenticated", id, (q) => q("select public.proponi_film($1, 2001, null, null, 777001, false)", [titolo]));
    const [r] = await admin<{ paese: string | null; motivazione: string | null; categoria: string | null; tmdb_id: number }>(
      "select paese, motivazione, categoria, tmdb_id from public.film where titolo = $1", [titolo]);
    expect(r).toEqual({ paese: null, motivazione: null, categoria: null, tmdb_id: 777001 });
  });

  test("lo stesso film di TMDB non si propone due volte finché è in attesa o approvato", async () => {
    const a = await creaUtente(emailUnica("doppio-a"));
    const b = await creaUtente(emailUnica("doppio-b"));
    await proponi(a, `Doppio ${a}`, { tmdbId: 777002 });
    await expect(proponi(b, `Doppio altro titolo ${b}`, { tmdbId: 777002 })).rejects.toThrow(/gia_proposto/);
  });

  test("senza id di TMDB lo stesso titolo e anno è un doppione, ignorando maiuscole e spazi", async () => {
    const a = await creaUtente(emailUnica("tit-a"));
    const b = await creaUtente(emailUnica("tit-b"));
    await proponi(a, `Titolo Uguale ${a}`, { tmdbId: undefined, anno: 1999 });
    await expect(
      proponi(b, `  titolo uguale ${a} `, { tmdbId: undefined, anno: 1999 }),
    ).rejects.toThrow(/gia_proposto/);
  });

  test("un film rifiutato si può riproporre", async () => {
    const a = await creaUtente(emailUnica("rif-a"));
    const b = await creaUtente(emailUnica("rif-b"));
    const amm = await creaUtente(emailUnica("amm"));
    await admin("insert into public.amministratori (utente_id) values ($1)", [amm]);
    const titolo = `Rifiutabile ${a}`;
    await proponi(a, titolo, { tmdbId: 777003 });
    const { id: filmId } = await conStato(titolo);
    await come("authenticated", amm, (q) => q("select public.decidi_film($1, 'rifiuta')", [filmId]));
    await expect(proponi(b, titolo, { tmdbId: 777003 })).resolves.toBeDefined();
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
