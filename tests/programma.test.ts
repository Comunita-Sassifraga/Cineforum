import { describe, expect, test } from "vitest";
import { calcolaProgramma, vintoPrima, type FilmIn, type SerataIn, type VotoIn } from "@/lib/voto/programma";

const serata = (id: string, data: string, filmAssegnatoId: string | null = null, votabile = true, ospite = false): SerataIn => ({
  id, data, votabile, filmAssegnatoId, ospite,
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

describe("film già in programma", () => {
  const programma = calcolaProgramma(
    [serata("s1", "2027-01-20", "A"), serata("s2", "2027-02-03", "B"), serata("s3", "2027-02-17", "C")],
    FILM,
    [],
  );

  test("un film vinto in una serata precedente è già in programma", () => {
    expect(vintoPrima(programma, "s2", "A")).toBe(true);
    expect(vintoPrima(programma, "s3", "A")).toBe(true);
    expect(vintoPrima(programma, "s3", "B")).toBe(true);
  });

  test("il film della serata stessa, delle serate seguenti o mai vinto non lo è", () => {
    expect(vintoPrima(programma, "s1", "A")).toBe(false);
    expect(vintoPrima(programma, "s1", "B")).toBe(false);
    expect(vintoPrima(programma, "s2", "C")).toBe(false);
    expect(vintoPrima(programma, "s2", "Z")).toBe(false);
  });

  test("una serata sconosciuta non dà nulla per vinto", () => {
    expect(vintoPrima(programma, "nessuna", "A")).toBe(false);
  });
});

describe("serata ospite (a cura di un'altra associazione)", () => {
  test("ha sempre il suo film, anche se non è votabile e altri film hanno voti", () => {
    const p = calcolaProgramma([serata("s1", "2027-05-12", "C", false, true)], FILM, voti("s1", "A", "A"));
    expect(p[0].filmId).toBe("C");
    expect(p[0].conteggi).toEqual({});
  });

  test("il suo film è riservato: non vince nessun'altra serata, nemmeno con tutti i voti", () => {
    const serate = [serata("s1", "2027-01-20", "A"), serata("s2", "2027-05-12", "C", false, true)];
    const p = calcolaProgramma(serate, FILM, voti("s1", "C", "C", "C", "B"));
    expect(p.map((v) => [v.serataId, v.filmId])).toEqual([["s1", "B"], ["s2", "C"]]);
  });

  test("senza voti una serata votabile non prende il film riservato", () => {
    const serate = [serata("s1", "2027-01-20"), serata("s2", "2027-02-03"), serata("s3", "2027-05-12", "A", false, true)];
    const p = calcolaProgramma(serate, FILM, []);
    expect(p.map((v) => v.filmId)).toEqual(["B", "C", "A"]);
  });

  test("una serata ospite senza film assegnato resta vuota e non consuma nulla", () => {
    const p = calcolaProgramma([serata("s1", "2027-05-12", null, false, true)], FILM, []);
    expect(p[0].filmId).toBeNull();
  });
});

describe("film fisso su una serata non votabile", () => {
  test("il film assegnato a una serata non votabile è riservato a quella serata", () => {
    const serate = [serata("s1", "2027-01-20"), serata("s2", "2027-05-12", "A", false)];
    const p = calcolaProgramma(serate, FILM, voti("s1", "A", "A", "A"));
    expect(p.map((v) => [v.serataId, v.filmId])).toEqual([["s1", "B"], ["s2", "A"]]);
  });

  test("una serata non votabile col film fisso non ne cambia al variare dei voti altrove", () => {
    const serate = [serata("s1", "2027-01-20"), serata("s2", "2027-02-03"), serata("s3", "2027-05-12", "B", false)];
    const p = calcolaProgramma(serate, FILM, []);
    expect(p.map((v) => v.filmId)).toEqual(["A", "C", "B"]);
  });
});
