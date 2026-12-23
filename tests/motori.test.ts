/** Ciò che leggono motori di ricerca e assistenti: robots, sitemap e dati strutturati. */
import { afterEach, describe, expect, test, vi } from "vitest";
import robots from "@/app/robots";
import { URL_APP } from "@/config/limits";
import { datiSerata, datiSito, inScript } from "@/lib/dati-strutturati";
import { messaggi } from "@/lib/i18n";

const SERATA = { id: "8f14e45f-ceea-467a-9c1e-5a8b2c3d4e5f", data: "2027-03-31", oraInizio: "21:00", luogo: null, votabile: true, aCuraDi: null };
const FILM = {
  id: "11111111-ceea-467a-9c1e-5a8b2c3d4e5f", titolo: "Le otto montagne", anno: 2022, paese: "Italia", motivazione: "Un'amicizia.",
  categoria: null, regista: "Felix van Groeningen e Charlotte Vandermeersch", link: null, tmdbId: 1, nomeProponente: "Anna", haLocandina: true,
};

describe("robots.txt", () => {
  const regole = robots();
  test("indica la sitemap e lascia leggere il calendario", () => {
    expect(regole.sitemap).toBe(`${URL_APP}/sitemap.xml`);
    expect(JSON.stringify(regole.rules)).toContain('"allow":"/"');
  });
  test("tiene fuori le pagine personali e di servizio", () => {
    const vietate = [regole.rules].flat().flatMap((r) => r.disallow ?? []);
    for (const p of ["/amministrazione", "/impostazioni", "/api/", "/auth/"]) expect(vietate).toContain(p);
  });
});

describe("sitemap.xml", () => {
  afterEach(() => vi.doUnmock("@/lib/db/calendario"));
  test("elenca le pagine pubbliche e ogni serata, nessuna pagina personale", async () => {
    vi.resetModules();
    vi.doMock("@/lib/db/calendario", () => ({ leggiVistaCalendario: async () => ({ serate: [SERATA], film: [], programma: [] }) }));
    const { default: sitemap } = await import("@/app/sitemap");
    const indirizzi = (await sitemap()).map((v) => v.url);
    expect(indirizzi).toEqual([`${URL_APP}/`, `${URL_APP}/classifica`, `${URL_APP}/serata/${SERATA.id}`]);
  });
});

describe("dati strutturati", () => {
  const t = messaggi("it");
  test("la serata è una proiezione con data nel fuso di Roma, luogo e film", () => {
    const d = datiSerata(t, SERATA, FILM);
    expect(d).toMatchObject({
      "@type": "ScreeningEvent",
      startDate: "2027-03-31T19:00:00.000Z", // le 21:00 di Roma, ora legale
      location: { "@type": "Place", name: "Teatro comunale di Ronco Canavese" },
      workPresented: { "@type": "Movie", name: "Le otto montagne", dateCreated: "2022" },
    });
  });
  test("chi ha proposto il film non ci finisce mai", () => {
    expect(JSON.stringify(datiSerata(t, SERATA, FILM))).not.toContain("Anna");
  });
  test("una serata senza film non dichiara un evento", () => expect(datiSerata(t, SERATA, null)).toBeNull());
  test("il sito dichiara chi lo cura", () => {
    expect(datiSito(t)).toMatchObject({ "@type": "WebSite", publisher: { "@type": "Organization" } });
  });
  test("un titolo non può chiudere il tag script", () => {
    const uscita = inScript({ name: "</script><script>alert(1)" });
    expect(uscita).not.toContain("<");
    expect(JSON.parse(uscita).name).toBe("</script><script>alert(1)");
  });
});
