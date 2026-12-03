import { describe, expect, test } from "vitest";
import { eUuid, percorsoInterno, reteDa } from "@/lib/rete";

describe("rete e percorsi", () => {
  test("reteDa preferisce l'indirizzo di Cloudflare, poi il primo di x-forwarded-for", () => {
    expect(reteDa(new Headers({ "cf-connecting-ip": "1.1.1.1", "x-forwarded-for": "2.2.2.2" }))).toBe("1.1.1.1");
    expect(reteDa(new Headers({ "x-forwarded-for": "2.2.2.2, 3.3.3.3" }))).toBe("2.2.2.2");
    expect(reteDa(new Headers())).toBe("sconosciuta");
  });

  test("percorsoInterno accetta solo percorsi del sito", () => {
    expect(percorsoInterno("/serata/abc")).toBe("/serata/abc");
    for (const cattivo of ["https://altro.example", "//altro.example", "/\\altro", "serata", "", null, undefined]) {
      expect(percorsoInterno(cattivo as never), String(cattivo)).toBe("/");
    }
  });

  test("eUuid riconosce solo identificatori veri", () => {
    expect(eUuid("3f2b8c1e-5a4d-4b7e-9c11-0123456789ab")).toBe(true);
    expect(eUuid("../../x")).toBe(false);
    expect(eUuid(undefined)).toBe(false);
  });
});
