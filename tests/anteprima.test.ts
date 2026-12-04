import { readFileSync, statSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { LINGUE } from "@/config/cineforum";
import { URL_APP } from "@/config/limits";
import { descrizioneSerata, metadatiCondivisione } from "@/lib/anteprima";
import { messaggi } from "@/lib/i18n";

describe("immagine di anteprima", () => {
  test("è un PNG 1200×630, abbastanza leggero per WhatsApp (sotto 300 KB)", () => {
    const percorso = "public/og-immagine.png";
    const dati = readFileSync(percorso);
    expect(dati.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect({ larghezza: dati.readUInt32BE(16), altezza: dati.readUInt32BE(20) }).toEqual({ larghezza: 1200, altezza: 630 });
    expect(statSync(percorso).size).toBeLessThan(300 * 1024);
  });
});

describe("metadatiCondivisione", () => {
  for (const lingua of LINGUE) {
    test(`${lingua}: titolo, descrizione, nome del sito e immagine nella lingua e col fuso giusti`, () => {
      const t = messaggi(lingua);
      const m = metadatiCondivisione({ lingua, titolo: t.app.nome, descrizione: t.app.descrizione });
      expect(String(m.metadataBase)).toBe(`${URL_APP}/`);
      expect(m.title).toBe(t.app.nome);
      expect(m.openGraph).toMatchObject({
        type: "website",
        siteName: t.app.nome,
        title: t.app.nome,
        description: t.app.descrizione,
        images: [{ url: "/og-immagine.png", width: 1200, height: 630, alt: t.app.immagineCondivisione }],
      });
      expect(m.twitter).toMatchObject({ card: "summary_large_image", title: t.app.nome });
    });
  }

  test("la lingua diventa il locale di Open Graph", () => {
    const loc = (l: (typeof LINGUE)[number]) => metadatiCondivisione({ lingua: l, titolo: "x", descrizione: "y" }).openGraph?.locale;
    expect({ it: loc("it"), fr: loc("fr"), en: loc("en"), es: loc("es") }).toEqual({
      it: "it_IT", fr: "fr_FR", en: "en_GB", es: "es_ES",
    });
  });

  test("con una locandina usa quella, senza forzare le misure", () => {
    const m = metadatiCondivisione({ lingua: "it", titolo: "x", descrizione: "y", immagine: "/locandina/abc" });
    expect(m.openGraph?.images).toEqual([{ url: "/locandina/abc", alt: messaggi("it").app.immagineCondivisione }]);
    expect(m.twitter?.images).toEqual(["/locandina/abc"]);
  });
});

describe("descrizioneSerata", () => {
  const t = messaggi("it");
  const film = { paese: "Italia", anno: 2005, categoria: "montagna" };

  test("data, ora, luogo e dati del film", () => {
    expect(descrizioneSerata(t, "it", { data: "2027-01-20", oraInizio: "21:00", luogo: "Teatro comunale di Ronco Canavese" }, film)).toBe(
      "mercoledì 20 gennaio · alle 21:00 · Teatro comunale di Ronco Canavese — Italia, 2005 · Montagna",
    );
  });

  test("senza ora, luogo o film le parti mancanti non compaiono", () => {
    expect(descrizioneSerata(t, "it", { data: "2027-01-20", oraInizio: null, luogo: null }, null)).toBe("mercoledì 20 gennaio");
  });
});
