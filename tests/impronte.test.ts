import { describe, expect, test } from "vitest";
import { impronta, indirizzoRete, normalizzaEmail } from "@/lib/auth/impronte";

describe("impronte", () => {
  test("la stessa chiave e lo stesso valore danno la stessa impronta, chiavi diverse no", () => {
    expect(impronta("a@b.it", "k1")).toBe(impronta("a@b.it", "k1"));
    expect(impronta("a@b.it", "k1")).not.toBe(impronta("a@b.it", "k2"));
    expect(impronta("a@b.it", "k1")).toMatch(/^[0-9a-f]{64}$/);
  });

  test("normalizzaEmail porta in minuscolo, toglie gli spazi e rifiuta ciò che non è un indirizzo", () => {
    expect(normalizzaEmail("  Mario@Example.IT ")).toBe("mario@example.it");
    expect(normalizzaEmail("senza-chiocciola")).toBeNull();
    expect(normalizzaEmail("a@b")).toBeNull();
    expect(normalizzaEmail("")).toBeNull();
    expect(normalizzaEmail(`${"a".repeat(250)}@b.it`)).toBeNull();
  });

  test("indirizzoRete prende il primo di x-forwarded-for, poi x-real-ip, poi un valore fisso", () => {
    expect(indirizzoRete(new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" }))).toBe("1.2.3.4");
    expect(indirizzoRete(new Headers({ "x-real-ip": "9.9.9.9" }))).toBe("9.9.9.9");
    expect(indirizzoRete(new Headers())).toBe("sconosciuto");
  });
});
