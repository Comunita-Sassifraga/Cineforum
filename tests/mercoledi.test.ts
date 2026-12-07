import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { LINGUE, PASSO_GIORNI, SEDE_NOME } from "@/config/cineforum";
import { giornoSettimana } from "@/lib/dates";
import { messaggi } from "@/lib/i18n";
import { calcolaProgramma } from "@/lib/voto/programma";
import { admin } from "./setup/db";

const MIGRAZIONE = "supabase/migrations/20261213090000_serate_ogni_mercoledi.sql";
const NUOVI = [
  { titolo: "Batman Begins", anno: 2005, categoria: "mondo", regista: "Christopher Nolan" },
  { titolo: "Everything Everywhere All at Once", anno: 2022, categoria: "mondo", regista: "Daniel Kwan e Daniel Scheinert" },
  { titolo: "Belle & Sebastien", anno: 2013, categoria: "bambini", regista: "Nicolas Vanier" },
  { titolo: "Honeyland", anno: 2019, categoria: "montagna", regista: "Tamara Kotevska e Ljubomir Stefanov" },
  { titolo: "Don't Look Up", anno: 2021, categoria: "mondo", regista: "Adam McKay" },
];
const parole = (t: string) => t.trim().split(/\s+/).length;

type Serata = { id: string; data: string; ora: string; luogo: string | null; votabile: boolean; a_cura_di: string | null; film_assegnato_id: string | null };
const serate = () =>
  admin<Serata>(
    `select id, to_char(data,'YYYY-MM-DD') as data, to_char(ora_inizio,'HH24:MI') as ora, luogo, votabile, a_cura_di, film_assegnato_id
       from public.serate where data between '2027-01-01' and '2027-12-31' order by data`);

describe("cadenza: ogni mercoledì", () => {
  test("il passo di configurazione è di 7 giorni", () => {
    expect(PASSO_GIORNI).toBe(7);
  });

  test("24 serate, tutte di mercoledì, alle 21:00 al teatro", async () => {
    const tutte = await serate();
    expect(tutte).toHaveLength(24);
    expect(tutte[0].data).toBe("2027-01-20");
    expect(tutte[23].data).toBe("2027-06-30");
    for (const s of tutte) {
      expect(giornoSettimana(s.data), s.data).toBe(3);
      expect(s.ora, s.data).toBe("21:00");
      expect(s.luogo, s.data).toBe(SEDE_NOME);
    }
  });

  test("tutte votabili, tranne la serata ospite (3 marzo) e quella già decisa (12 maggio)", async () => {
    const fisse = (await serate()).filter((s) => !s.votabile).map((s) => s.data);
    expect(fisse).toEqual(["2027-03-03", "2027-05-12"]);
  });

  test("il testo del calendario dice «ogni mercoledì» in tutte le lingue", () => {
    expect(messaggi("it").calendario.introduzione).toMatch(/Ogni mercoledì/);
    expect(messaggi("en").calendario.introduzione).toMatch(/Every Wednesday/i);
    expect(messaggi("fr").calendario.introduzione).toMatch(/Chaque mercredi/i);
    expect(messaggi("es").calendario.introduzione).toMatch(/Cada miércoles|Todos los miércoles/i);
    for (const l of LINGUE) expect(messaggi(l).calendario.introduzione, l).not.toMatch(/due|two|deux|dos|cada dos|de cada dos/i);
  });
});

describe("i cinque film nuovi", () => {
  test("ci sono, approvati, con categoria, regista e trama di 35-50 parole", async () => {
    for (const n of NUOVI) {
      const trovati = await admin<{ anno: number; categoria: string; regista: string; stato: string; motivazione: string; paese: string }>(
        "select anno, categoria, regista, stato, motivazione, paese from public.film where titolo = $1", [n.titolo]);
      expect(trovati, n.titolo).toHaveLength(1);
      expect({ anno: trovati[0].anno, categoria: trovati[0].categoria, regista: trovati[0].regista, stato: trovati[0].stato }, n.titolo).toEqual({
        anno: n.anno, categoria: n.categoria, regista: n.regista, stato: "approvato",
      });
      expect(trovati[0].paese.length, n.titolo).toBeGreaterThan(2);
      expect(parole(trovati[0].motivazione), n.titolo).toBeGreaterThanOrEqual(35);
      expect(parole(trovati[0].motivazione), n.titolo).toBeLessThanOrEqual(50);
    }
  });

  test("senza nessun voto, ogni serata votabile ha un film e nessun film compare due volte", async () => {
    const ss = await serate();
    const film = await admin<{ id: string; ordine_iniziale: number | null }>(
      "select id, ordine_iniziale from public.film where stato = 'approvato' and proposto_da is null");
    const programma = calcolaProgramma(
      ss.map((s) => ({ id: s.id, data: s.data, votabile: s.votabile, filmAssegnatoId: s.film_assegnato_id, ospite: s.a_cura_di !== null })),
      film.map((f) => ({ id: f.id, ordineIniziale: f.ordine_iniziale ?? Number.MAX_SAFE_INTEGER, stato: "approvato" as const })),
      [],
    );
    const vuote = programma.filter((v) => v.filmId === null).map((v) => ss.find((s) => s.id === v.serataId)?.data);
    expect(vuote).toEqual([]);
    const ids = programma.map((v) => v.filmId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("le 12 serate nuove hanno già un film, tutti diversi", async () => {
    const nuove = ["2027-01-27", "2027-02-10", "2027-02-24", "2027-03-10", "2027-03-24", "2027-04-07", "2027-04-21", "2027-05-05", "2027-05-19", "2027-06-02", "2027-06-16", "2027-06-30"];
    const ss = (await serate()).filter((s) => nuove.includes(s.data));
    expect(ss).toHaveLength(12);
    expect(ss.every((s) => s.film_assegnato_id !== null)).toBe(true);
    expect(new Set(ss.map((s) => s.film_assegnato_id)).size).toBe(12);
  });
});

describe("la migrazione si può rilanciare senza duplicare nulla", () => {
  test("seconda esecuzione: stesse serate, stessi film", async () => {
    const conta = async () => {
      const [a] = await admin<{ n: string }>("select count(*) as n from public.serate");
      const [b] = await admin<{ n: string }>("select count(*) as n from public.film");
      return { serate: Number(a.n), film: Number(b.n) };
    };
    const prima = await conta();
    await admin(readFileSync(MIGRAZIONE, "utf8"));
    expect(await conta()).toEqual(prima);
  });
});
