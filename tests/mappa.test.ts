import { describe, expect, test } from "vitest";
import { SEDE_COORDINATE, SEDE_NOME } from "@/config/cineforum";
import { urlMappa } from "@/lib/mappa";

describe("collegamento a Google Maps", () => {
  test("cerca il luogo per nome e lo situa a Ronco Canavese se il nome non lo dice già", () => {
    const url = new URL(urlMappa("Teatro comunale"));
    expect(url.origin + url.pathname).toBe("https://www.google.com/maps/search/");
    expect(url.searchParams.get("api")).toBe("1");
    expect(url.searchParams.get("query")).toBe("Teatro comunale, Ronco Canavese");
  });

  test("non ripete il paese se il luogo lo contiene già, in qualsiasi maiuscola", () => {
    const url = new URL(urlMappa("Teatro comunale di RONCO Canavese"));
    expect(url.searchParams.get("query")).toBe("Teatro comunale di RONCO Canavese");
  });

  test("caratteri speciali e spazi si codificano: nessun testo finisce nell'indirizzo senza protezione", () => {
    const grezzo = urlMappa("Sala & «Bar» #1?x=y");
    expect(grezzo).not.toMatch(/[ «»#]/);
    expect(new URL(grezzo).searchParams.get("query")).toBe("Sala & «Bar» #1?x=y, Ronco Canavese");
  });

  test("la sede ufficiale apre il pin sulle sue coordinate esatte", () => {
    expect(SEDE_COORDINATE).toBe("45.498981973419504,7.546036827413942");
    const url = new URL(urlMappa(SEDE_NOME));
    expect(url.searchParams.get("query")).toBe(SEDE_COORDINATE);
    expect(urlMappa(`  ${SEDE_NOME} `)).toBe(urlMappa(SEDE_NOME));
  });
});
