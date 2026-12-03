import { describe, expect, test } from "vitest";
import { MIN_VOTI_CLASSIFICA } from "@/config/cineforum";
import { ordinaClassifica } from "@/lib/classifica";

const riga = (filmId: string, media: number, valutazioni: number, titolo = filmId) => ({ filmId, titolo, media, valutazioni });

describe("classifica", () => {
  test("sotto il minimo di valutazioni è pochiVoti, senza posizione e in fondo", () => {
    const r = ordinaClassifica([
      riga("poche", 10, MIN_VOTI_CLASSIFICA - 1),
      riga("giusta", 6, MIN_VOTI_CLASSIFICA),
    ]);
    expect(r.map((x) => [x.filmId, x.pochiVoti, x.posizione])).toEqual([
      ["giusta", false, 1],
      ["poche", true, null],
    ]);
  });

  test("ordine per media, poi per numero di valutazioni, poi per titolo", () => {
    const r = ordinaClassifica([
      riga("c", 7, 6, "Zeta"),
      riga("a", 9, 5, "Beta"),
      riga("b", 7, 9, "Gamma"),
      riga("d", 7, 6, "Alfa"),
    ]);
    expect(r.map((x) => x.filmId)).toEqual(["a", "b", "d", "c"]);
    expect(r.map((x) => x.posizione)).toEqual([1, 2, 3, 4]);
  });

  test("media 8.25 diventa 8.3 e 7.04 diventa 7.0", () => {
    const r = ordinaClassifica([riga("x", 8.25, 8), riga("y", 7.04, 8)]);
    expect(r.map((x) => x.media)).toEqual([8.3, 7]);
  });

  test("a parità di media arrotondata decide il numero di valutazioni, non il decimale nascosto", () => {
    const r = ordinaClassifica([riga("meno", 7.04, 6), riga("piu", 6.96, 9)]);
    // Entrambe mostrano 7.0: sopra sta chi ha più valutazioni.
    expect(r.map((x) => [x.filmId, x.media])).toEqual([["piu", 7], ["meno", 7]]);
  });

  test("i film con poche valutazioni sono ordinati tra loro con le stesse regole", () => {
    const r = ordinaClassifica([riga("p1", 5, 1), riga("p2", 8, 2)]);
    expect(r.map((x) => x.filmId)).toEqual(["p2", "p1"]);
    expect(r.every((x) => x.pochiVoti && x.posizione === null)).toBe(true);
  });

  test("classifica vuota se non ci sono valutazioni", () => {
    expect(ordinaClassifica([])).toEqual([]);
  });

  test("non modifica l'elenco ricevuto", () => {
    const ingresso = [riga("b", 5, 5), riga("a", 9, 5)];
    ordinaClassifica(ingresso);
    expect(ingresso.map((x) => x.filmId)).toEqual(["b", "a"]);
  });
});
