/**
 * Chi può chiamare che cosa. Ogni route e ogni azione del server è un indirizzo
 * raggiungibile da chiunque: qui sono elencate tutte, con il controllo che le
 * protegge. Una porta nuova, o una a cui si toglie il controllo, fa fallire il test.
 * Le regole vere stanno nel database (tests/rls.test.ts): questa è la prima rete.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const APP = join(import.meta.dirname, "../app");
const file = (nome: string) =>
  (readdirSync(APP, { recursive: true }) as string[]).map((f) => f.replaceAll("\\", "/")).filter((f) => f.split("/").pop() === nome).sort();

const PUBBLICA = "pubblica";

/** Ogni route, con ciò che deve comparire nel codice prima di rispondere. */
const ROUTE: Record<string, string> = {
  "api/mestieri/avvisi/route.ts": "rifiutaSenzaSegreto(richiesta)",
  "api/mestieri/pulizie/route.ts": "rifiutaSenzaSegreto(richiesta)",
  "api/salute/route.ts": PUBBLICA, // solo «ok» o no, nessun dato
  "auth/conferma/route.ts": "verificaLink(", // il codice monouso dell'email
  "impostazioni/dati/route.ts": "await utenteAttuale()",
  "locandina/[id]/route.ts": PUBBLICA, // solo film approvati (leggiLocandina)
};

/** Azioni che chiunque può chiamare, di proposito. */
const AZIONI_PUBBLICHE = new Set([
  "richiediAccesso", // limite per email e per rete in consenti_richiesta_link
  "esciAction", // chiude solo la propria sessione
  "impostaLingua", // un cookie, su un elenco chiuso di valori
]);
const CONTROLLI = ["await amministratore()", "await persona()", "await conIdentita(formData)", "await utenteAttuale()"];

describe("route", () => {
  test("sono tutte elencate qui", () => expect(file("route.ts")).toEqual(Object.keys(ROUTE).sort()));
  for (const [rotta, controllo] of Object.entries(ROUTE)) {
    if (controllo === PUBBLICA) continue;
    test(rotta, () => expect(readFileSync(join(APP, rotta), "utf8")).toContain(controllo));
  }
});

describe("azioni del server", () => {
  const viste: string[] = [];
  for (const f of file("actions.ts")) {
    const parti = readFileSync(join(APP, f), "utf8").split(/^export async function /m).slice(1);
    for (const parte of parti) {
      const nome = parte.match(/^\w+/)![0];
      viste.push(nome);
      if (AZIONI_PUBBLICHE.has(nome)) continue;
      test(`${f}: ${nome} controlla chi chiama`, () => {
        expect(CONTROLLI.some((c) => parte.includes(c))).toBe(true);
      });
    }
  }
  test("le azioni pubbliche elencate esistono ancora", () => {
    for (const nome of AZIONI_PUBBLICHE) expect(viste).toContain(nome);
  });

  test("tutto ciò che è amministrazione passa da amministratore()", () => {
    const parti = readFileSync(join(APP, "amministrazione/actions.ts"), "utf8").split(/^export async function /m).slice(1);
    for (const parte of parti) expect(parte).toContain("await amministratore()");
  });
});
