import { describe, expect, test } from "vitest";
import { calcolaProgramma, type FilmIn, type SerataIn, type VotoIn } from "@/lib/voto/programma";

const serata = (id: string, data: string, filmAssegnatoId: string | null = null, votabile = true): SerataIn => ({
  id, data, votabile, filmAssegnatoId,
});
const film = (id: string, ordineIniziale: number, stato: FilmIn["stato"] = "approvato"): FilmIn => ({
  id, ordineIniziale, stato,
});
const voti = (serataId: string, ...filmIds: string[]): VotoIn[] => filmIds.map((filmId) => ({ serataId, filmId }));

const FILM = [film("A", 1), film("B", 2), film("C", 3)];

describe("esito del voto", () => {
  test("vince il film con più voti", () => {
    const p = calcolaProgramma([serata("s1", "2027-01-20", "A")], FILM, voti("s1", "B", "B", "C", "A"));
    expect(p[0].filmId).toBe("B");
    expect(p[0].conteggi).toEqual({ A: 1, B: 2, C: 1 });
  });

  test("zero voti: resta il film assegnato", () => {
    const p = calcolaProgramma([serata("s1", "2027-01-20", "C")], FILM, []);
    expect(p[0].filmId).toBe("C");
  });

  test("parità: vince l'ordineIniziale più basso", () => {
    const p = calcolaProgramma([serata("s1", "2027-01-20", "C")], FILM, voti("s1", "C", "B"));
    expect(p[0].filmId).toBe("B");
  });

  test("lo stesso film in testa in due serate va alla prima e la seconda passa al successivo", () => {
    const serate = [serata("s2", "2027-02-03"), serata("s1", "2027-01-20")];
    const p = calcolaProgramma(serate, FILM, [...voti("s1", "B", "B"), ...voti("s2", "B", "B", "B", "C")]);
    expect(p.map((v) => [v.serataId, v.filmId])).toEqual([["s1", "B"], ["s2", "C"]]);
  });

  test("un film ritirato non conta: i suoi voti restano ma la serata passa al successivo", () => {
    const f = [film("A", 1), film("B", 2, "ritirato"), film("C", 3)];
    const p = calcolaProgramma([serata("s1", "2027-01-20", "A")], f, voti("s1", "B", "B", "C"));
    expect(p[0].filmId).toBe("C");
    expect(p[0].conteggi.B).toBe(2);
  });

  test("se l'assegnato è ritirato e non ha voti, passa al primo non ancora vinto", () => {
    const f = [film("A", 1), film("B", 2, "ritirato"), film("C", 3)];
    const serate = [serata("s1", "2027-01-20", "A"), serata("s2", "2027-02-03", "B")];
    const p = calcolaProgramma(serate, f, []);
    expect(p.map((v) => v.filmId)).toEqual(["A", "C"]);
  });

  test("una serata non votabile senza assegnazione ha filmId null", () => {
    const p = calcolaProgramma([serata("s1", "2027-06-09", null, false)], FILM, voti("s1", "A"));
    expect(p[0].filmId).toBeNull();
  });

  test("senza film disponibili la serata resta vuota", () => {
    const serate = [serata("s1", "2027-01-20", "A"), serata("s2", "2027-02-03", "A")];
    const p = calcolaProgramma(serate, [film("A", 1)], []);
    expect(p.map((v) => v.filmId)).toEqual(["A", null]);
  });

  test("i film non approvati non vincono mai, nemmeno con tutti i voti", () => {
    const f = [film("A", 1), film("B", 2, "in_attesa"), film("C", 3, "rifiutato")];
    const p = calcolaProgramma([serata("s1", "2027-01-20", "A")], f, voti("s1", "B", "C", "C"));
    expect(p[0].filmId).toBe("A");
  });
});
