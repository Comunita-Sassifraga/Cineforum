import { describe, expect, test } from "vitest";
import { erroreDb } from "@/lib/db/errore";

describe("erroreDb", () => {
  test("riporta messaggio, codice, dettagli e suggerimento", () => {
    const e = erroreDb({ message: "permission denied for table serate", code: "42501", details: "d", hint: "h" });
    expect(e.message).toContain("permission denied for table serate");
    expect(e.message).toContain("42501");
    expect(e.message).toContain("d");
    expect(e.message).toContain("h");
  });

  test("un messaggio vuoto non produce un errore muto", () => {
    const e = erroreDb({ message: "", code: "PGRST301" });
    expect(e.message).not.toBe("");
    expect(e.message).toContain("PGRST301");
  });

  test("senza nessun campo dice almeno che viene dal database", () => {
    expect(erroreDb({ message: "" }).message).toMatch(/database/i);
  });
});
