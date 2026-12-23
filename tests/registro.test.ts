import { afterEach, describe, expect, test, vi } from "vitest";
import { registraErrore, ripulisci } from "@/lib/registro";

describe("ripulisci: niente indirizzi né segreti nei log", () => {
  test.each([
    ["Key (email)=(anna.rossi+x@example.org) already exists", "anna.rossi"],
    ["connessione da 93.41.12.7 rifiutata", "93.41.12.7"],
    ["connessione da 2001:db8:85a3::8a2e:370:7334 rifiutata", "8a2e:370"],
    ["GET https://api.themoviedb.org/3/x?api_key=abcdef123456&query=y", "abcdef123456"],
    ["GET /auth/conferma?token_hash=pkce_9f8e7d&type=magiclink", "pkce_9f8e7d"],
    ["Authorization: Bearer abc.def-ghi", "abc.def-ghi"],
  ])("%s", (testo, segreto) => {
    expect(ripulisci(testo)).not.toContain(segreto);
  });

  test("lascia leggibile il resto", () => {
    expect(ripulisci("permission denied for table serate [codice 42501] alle 21:00:05")).toBe(
      "permission denied for table serate [codice 42501] alle 21:00:05",
    );
  });
});

describe("registraErrore", () => {
  afterEach(() => vi.restoreAllMocks());

  test("scrive una riga JSON con il punto del codice e il messaggio ripulito", () => {
    const spia = vi.spyOn(console, "error").mockImplementation(() => {});
    registraErrore("serata.vota", new Error("fallito per anna@example.org"));
    expect(spia).toHaveBeenCalledTimes(1);
    const riga = JSON.parse(String(spia.mock.calls[0]![0]));
    expect(riga).toMatchObject({ livello: "errore", dove: "serata.vota", tipo: "Error" });
    expect(riga.messaggio).toContain("fallito per");
    expect(riga.messaggio).not.toContain("anna@");
  });

  test("accetta anche ciò che non è un Error, senza lanciare", () => {
    const spia = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const strano of [undefined, null, "testo", { a: 1 }]) registraErrore("x", strano);
    expect(spia).toHaveBeenCalledTimes(4);
  });
});
