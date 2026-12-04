/**
 * Installazione sul telefono e lettura senza connessione.
 *
 * Gira senza Supabase, come tests/tokens.test.ts. Tre cose:
 *
 *  1. il manifesto dice ciò che serve al telefono, con i colori dei token e i
 *     nomi di messages/it.json;
 *  2. le icone esistono, sono PNG e sono quadrate della misura dichiarata;
 *  3. **che cosa conserva la copia locale.** Il test esegue public/sw.js per
 *     davvero e gli chiede, indirizzo per indirizzo, che cosa metterebbe da
 *     parte; poi ne guida il gestore di fetch con una rete e un archivio finti,
 *     per controllare che una pagina che nessuno può conservare non venga
 *     conservata nemmeno quando la rete risponde.
 *
 * La terza è la guardia: se un giorno la copia si allarga a una pagina con un
 * voto o un nome pubblico, questo test fallisce.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createContext, runInContext } from "node:vm";
import { describe, expect, it } from "vitest";
import manifesto from "@/app/manifest";
import { colori } from "@/config/tokens";
import { messaggi } from "@/lib/i18n";

const m = messaggi("it");

const RADICE = join(import.meta.dirname, "..");
const ORIGINE = "https://cineforum.sassifraga.org";

// ---------------------------------------------------------------------------
// 1. The manifest
// ---------------------------------------------------------------------------

describe("manifesto per l'installazione", () => {
  const manifest = manifesto();

  it("porta i nomi dei testi, non nomi scritti nel codice", () => {
    expect(manifest.name).toBe(m.app.nome);
    expect(manifest.short_name).toBe(m.app.nomeBreve);
    expect(manifest.description).toBe(m.app.descrizione);
    // What fits under the icon on a phone is about twelve characters.
    expect(manifest.short_name!.length).toBeLessThanOrEqual(12);
  });

  it("si apre sul calendario, senza barra degli indirizzi", () => {
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.lang).toBe("it");
  });

  it("usa i colori dei token, mai un colore scritto a mano (regola 12)", () => {
    expect(manifest.background_color).toBe(colori.sfondo);
    expect(manifest.theme_color).toBe(colori.sfondo);
  });

  it("dichiara un'icona per Android, una grande e una ritagliabile", () => {
    const icone = manifest.icons ?? [];
    const misure = icone.map((i) => i.sizes);
    expect(misure).toContain("192x192");
    expect(misure).toContain("512x512");
    expect(icone.some((i) => i.purpose === "maskable")).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// 2. The icons
// ---------------------------------------------------------------------------

/** Width and height read from the PNG header itself, not from the file name. */
function misuraPng(percorso: string): { larghezza: number; altezza: number } {
  const file = readFileSync(percorso);
  expect(file.subarray(0, 8).toString("hex"), `${percorso} non è un PNG`).toBe("89504e470d0a1a0a");
  expect(file.subarray(12, 16).toString("ascii")).toBe("IHDR");
  return { larghezza: file.readUInt32BE(16), altezza: file.readUInt32BE(20) };
}

describe("icone per la schermata Home", () => {
  const dichiarate = (manifesto().icons ?? []).map((icona) => ({
    file: String(icona.src),
    lato: Number(String(icona.sizes).split("x")[0]),
  }));
  // iPhone ignores the manifest and takes this one from the page's head.
  const tutte = [...dichiarate, { file: "/icona-apple-180.png", lato: 180 }];

  for (const { file, lato } of tutte) {
    it(`${file} esiste ed è quadrata di ${lato}`, () => {
      const percorso = join(RADICE, "public", file.replace(/^\//, ""));
      expect(existsSync(percorso), `manca ${file}`).toBe(true);
      expect(misuraPng(percorso)).toEqual({ larghezza: lato, altezza: lato });
    });
  }
});

// ---------------------------------------------------------------------------
// 3. What the local copy keeps — public/sw.js
// ---------------------------------------------------------------------------

type Ascoltatori = Record<string, (evento: unknown) => void>;

/** A store that remembers what was put in it, standing in for the browser's. */
function copieFinte() {
  const contenuto = new Map<string, Map<string, string>>();
  const caches = {
    async open(nome: string) {
      const dentro = contenuto.get(nome) ?? new Map<string, string>();
      contenuto.set(nome, dentro);
      return {
        async put(indirizzo: string, risposta: Response) {
          dentro.set(String(indirizzo), await risposta.text());
        },
        async match(indirizzo: string) {
          const corpo = dentro.get(String(indirizzo));
          return corpo === undefined ? undefined : new Response(corpo);
        },
      };
    },
    async keys() {
      return [...contenuto.keys()];
    },
    async delete(nome: string) {
      return contenuto.delete(nome);
    },
  };
  /** Every address stored, whatever the copy it went into. */
  const conservati = () => [...contenuto.values()].flatMap((c) => [...c.keys()]);
  return { caches, conservati };
}

/**
 * Runs public/sw.js the way the browser would: it is plain JavaScript with
 * no imports, so a bare context with the few browser objects it touches is
 * enough to get the real code under test rather than a copy of its rules.
 */
function caricaCopiaLocale(rete: (indirizzo: string) => Response) {
  const codice = readFileSync(join(RADICE, "public", "sw.js"), "utf8");
  const ascoltatori: Ascoltatori = {};
  const { caches, conservati } = copieFinte();
  const contesto = createContext({
    URL,
    Response,
    caches,
    fetch: async (richiesta: string | { url: string }) =>
      rete(typeof richiesta === "string" ? new URL(richiesta, ORIGINE).toString() : richiesta.url),
    self: {
      location: { origin: ORIGINE },
      addEventListener: (nome: string, fn: (evento: unknown) => void) => {
        ascoltatori[nome] = fn;
      },
      skipWaiting: async () => {},
      clients: { claim: async () => {} },
    },
  });
  runInContext(codice, contesto);
  const daConservare = runInContext("daConservare", contesto) as (
    indirizzo: string,
    navigazione: boolean,
  ) => string | null;
  return { daConservare, ascoltatori, conservati };
}

const senzaRete = () => {
  throw new Error("nessuna rete");
};

describe("la copia locale conserva il solo calendario", () => {
  const { daConservare } = caricaCopiaLocale(senzaRete);

  for (const indirizzo of ["/", "/senza-collegamento"]) {
    it(`conserva la pagina ${indirizzo}`, () => {
      expect(daConservare(`${ORIGINE}${indirizzo}`, true)).toBe("pagina");
    });
  }

  // Voti, nomi pubblici, dati personali e amministrazione: una copia sul
  // telefono di un altro non si può ritirare.
  const mai = [
    "/classifica",
    "/proponi",
    "/impostazioni",
    "/impostazioni/dati",
    "/amministrazione",
    "/accedi",
    "/esci",
    "/serata/8f14e45f-ceea-467a-9c1e-5a8b2c3d4e5f",
    "/auth/conferma?token_hash=xxx&type=magiclink",
    "/api/mestieri/pulizie",
  ];
  for (const indirizzo of mai) {
    it(`non conserva mai ${indirizzo}`, () => {
      expect(daConservare(`${ORIGINE}${indirizzo}`, true)).toBeNull();
      expect(daConservare(`${ORIGINE}${indirizzo}`, false)).toBeNull();
    });
  }

  it("conserva i file con cui le pagine sono disegnate", () => {
    expect(daConservare(`${ORIGINE}/_next/static/css/abc.css`, false)).toBe("risorsa");
    expect(daConservare(`${ORIGINE}/_next/static/media/inclusive.woff2`, false)).toBe("risorsa");
    expect(daConservare(`${ORIGINE}/icona-512.png`, false)).toBe("risorsa");
    // Il logo dell'intestazione (collegamento a sassifraga.org) deve esserci anche senza rete.
    expect(daConservare(`${ORIGINE}/logo-sassifraga.png`, false)).toBe("risorsa");
    expect(
      daConservare(`${ORIGINE}/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Flogo.png&w=128&q=75`, false),
    ).toBe("risorsa");
  });

  it("non conserva niente di un altro sito", () => {
    for (const altrove of ["https://www.sassifraga.org/", "https://esempio.test/_next/static/x.js"]) {
      expect(daConservare(altrove, true)).toBeNull();
      expect(daConservare(altrove, false)).toBeNull();
    }
  });
});

describe("la copia locale in funzione", () => {
  const navigazione = (percorso: string, metodo = "GET") => ({
    method: metodo,
    mode: "navigate",
    url: `${ORIGINE}${percorso}`,
  });

  /** Esegue il gestore di fetch e restituisce ciò che ha risposto, se ha risposto. */
  async function chiedi(
    ascoltatori: Ascoltatori,
    richiesta: ReturnType<typeof navigazione>,
  ): Promise<Response | undefined> {
    let risposta: Promise<Response> | undefined;
    ascoltatori.fetch({ request: richiesta, respondWith: (p: Promise<Response>) => (risposta = p) });
    return risposta ? await risposta : undefined;
  }

  const conRete = (indirizzo: string) =>
    new Response(`pagina ${new URL(indirizzo).pathname}${new URL(indirizzo).search}`, { status: 200 });

  /** Una copia installata con la connessione, che poi la perde. */
  async function copiaInstallata() {
    let collegato = true;
    const caricata = caricaCopiaLocale((indirizzo) => {
      if (!collegato) throw new Error("nessuna rete");
      return conRete(indirizzo);
    });
    const atteso: Promise<unknown>[] = [];
    caricata.ascoltatori.install({ waitUntil: (p: Promise<unknown>) => atteso.push(p) });
    await Promise.all(atteso);
    return { ...caricata, stacca: () => (collegato = false) };
  }

  it("conserva il calendario mentre lo mostra", async () => {
    const { ascoltatori, conservati } = caricaCopiaLocale(conRete);
    await chiedi(ascoltatori, navigazione("/"));
    expect(conservati()).toContain(`${ORIGINE}/`);
  });

  it("mostra la pagina di una serata e la classifica senza conservarne niente", async () => {
    const { ascoltatori, conservati } = caricaCopiaLocale(conRete);
    for (const percorso of ["/serata/qualunque-identificativo", "/classifica", "/impostazioni"]) {
      const risposta = await chiedi(ascoltatori, navigazione(percorso));
      expect(await risposta!.text(), percorso).toBe(`pagina ${percorso}`);
      expect(conservati(), percorso).not.toContain(`${ORIGINE}${percorso}`);
    }
  });

  it("all'installazione mette da parte il calendario e la cortesia", async () => {
    const { conservati } = await copiaInstallata();
    expect(conservati().sort()).toEqual([`${ORIGINE}/`, `${ORIGINE}/senza-collegamento`]);
  });

  it("senza collegamento il calendario resta, il resto è la cortesia", async () => {
    const { ascoltatori, stacca } = await copiaInstallata();
    stacca();

    const calendario = await chiedi(ascoltatori, navigazione("/"));
    expect(await calendario!.text()).toBe("pagina /");

    for (const percorso of ["/classifica", "/proponi", "/impostazioni", "/serata/qualunque-identificativo"]) {
      const risposta = await chiedi(ascoltatori, navigazione(percorso));
      expect(await risposta!.text(), percorso).toBe("pagina /senza-collegamento");
    }
  });

  it("non tocca quello che scrive: votare, proporre, inserire il codice", async () => {
    const { ascoltatori } = caricaCopiaLocale(conRete);
    const risposta = await chiedi(ascoltatori, navigazione("/proponi", "POST"));
    expect(risposta).toBeUndefined();
  });
});
