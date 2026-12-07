import { describe, expect, test } from "vitest";
import { mescola, ordinaCandidati } from "@/lib/voto/ordine-candidati";

/** Generatore finto: restituisce i valori dati, uno dopo l'altro. */
const sequenza = (...valori: number[]) => {
  let i = 0;
  return () => valori[i++ % valori.length];
};

describe("mescola", () => {
  test("restituisce gli stessi elementi, senza modificare l'originale", () => {
    const originale = [1, 2, 3, 4, 5];
    const risultato = mescola(originale, sequenza(0.1, 0.9, 0.5, 0.3));
    expect([...risultato].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(originale).toEqual([1, 2, 3, 4, 5]);
    expect(risultato).not.toBe(originale);
  });

  test("con lo stesso generatore l'ordine è lo stesso; con uno diverso cambia", () => {
    const a = mescola(["a", "b", "c", "d"], sequenza(0.0, 0.0, 0.0));
    const b = mescola(["a", "b", "c", "d"], sequenza(0.0, 0.0, 0.0));
    const c = mescola(["a", "b", "c", "d"], sequenza(0.99, 0.99, 0.99));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  test("liste vuote o di un solo elemento restano come sono", () => {
    expect(mescola([], Math.random)).toEqual([]);
    expect(mescola(["solo"], Math.random)).toEqual(["solo"]);
  });

  test("con il generatore vero ogni elemento può capitare al primo posto", () => {
    const primi = new Set<string>();
    for (let i = 0; i < 600; i++) primi.add(mescola(["a", "b", "c"], Math.random)[0]);
    expect(primi).toEqual(new Set(["a", "b", "c"]));
  });
});

describe("ordinaCandidati", () => {
  const candidati = [
    { film: { titolo: "Più votato" }, voti: 9 },
    { film: { titolo: "Mediano" }, voti: 3 },
    { film: { titolo: "Senza voti" }, voti: 0 },
  ];

  test("non mette in cima i più votati: l'ordine non dipende dai voti", () => {
    const primi = new Set<string>();
    for (let i = 0; i < 600; i++) primi.add(ordinaCandidati(candidati, Math.random)[0].film.titolo);
    expect(primi).toEqual(new Set(["Più votato", "Mediano", "Senza voti"]));
  });

  test("tiene insieme ogni film col suo conteggio", () => {
    const risultato = ordinaCandidati(candidati, sequenza(0.7, 0.2));
    for (const c of risultato) expect(c.voti).toBe(candidati.find((x) => x.film.titolo === c.film.titolo)?.voti);
  });
});
