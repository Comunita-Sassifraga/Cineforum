import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { Intestazione } from "@/components/Intestazione";
import { LINGUE } from "@/config/cineforum";
import { URL_SITO } from "@/config/limits";
import { messaggi } from "@/lib/i18n";

const FILE_LOGO = "logo-sassifraga.png";
/** Il logo è mostrato alto 40 px: un file più grande di così sarebbe peso inutile per chi apre la pagina. */
const PESO_MASSIMO_LOGO = 30 * 1024;

const disegna = (lingua: (typeof LINGUE)[number], connesso = false) =>
  renderToStaticMarkup(createElement(Intestazione, { t: messaggi(lingua), connesso }));

describe("logo nell'intestazione", () => {
  for (const lingua of LINGUE) {
    test(`${lingua}: il logo è un collegamento al sito dell'associazione, con un testo alternativo che dice dove porta`, () => {
      const html = disegna(lingua);
      const alt = messaggi(lingua).intestazione.logoSito;
      expect(alt.trim().length).toBeGreaterThan(0);
      expect(html).toContain(`<a href="${URL_SITO}"`);
      expect(html).toContain(`src="/${FILE_LOGO}"`);
      expect(html).toContain(`alt="${alt}"`);
    });
  }

  test("il collegamento si apre nella stessa scheda e ha un'area di tocco di almeno 44 px", () => {
    const html = disegna("it");
    const collegamento = html.match(/<a href="https:\/\/www\.sassifraga\.org"[^>]*>/)?.[0] ?? "";
    expect(collegamento).not.toBe("");
    expect(collegamento).not.toContain("target=");
    expect(collegamento).toContain("min-h-tocco");
    expect(collegamento).toContain("min-w-tocco");
  });

  test("l'immagine usa l'altezza del logo dai token", () => {
    const immagine = disegna("it").match(/<img[^>]*>/)?.[0] ?? "";
    expect(immagine).toContain("h-logo");
  });

  test("il nome del Film Club continua a portare al calendario", () => {
    expect(disegna("it")).toContain(`<a class="text-titolo-sezione font-grassetto text-testo no-underline" href="/">`);
  });

  test("il logo c'è anche per chi ha già fatto l'accesso", () => {
    expect(disegna("it", true)).toContain(`src="/${FILE_LOGO}"`);
  });

  test("il file del logo esiste ed è leggero", () => {
    const percorso = join(import.meta.dirname, "..", "public", FILE_LOGO);
    expect(existsSync(percorso)).toBe(true);
    expect(statSync(percorso).size).toBeLessThan(PESO_MASSIMO_LOGO);
  });
});
