import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const DATI = { profilo: { email: "a@example.test" }, voti: [], presenze: [], valutazioni: [], proposte: [] };

describe("scarica i miei dati", () => {
  let utente: { id: string } | null;
  let errore: unknown;
  const chiamate: string[] = [];

  beforeEach(() => {
    utente = { id: "u1" };
    errore = null;
    chiamate.length = 0;
    vi.resetModules();
    vi.doMock("@/lib/auth/sessione", () => ({ utenteAttuale: async () => utente }));
    vi.doMock("@/lib/db/server", () => ({
      clientServer: async () => ({
        rpc: async (nome: string) => {
          chiamate.push(nome);
          return { data: errore ? null : DATI, error: errore };
        },
      }),
    }));
  });
  afterEach(() => {
    vi.doUnmock("@/lib/auth/sessione");
    vi.doUnmock("@/lib/db/server");
  });

  const chiama = async () => {
    const { GET } = await import("@/app/impostazioni/dati/route");
    return GET(new Request("http://127.0.0.1:3000/impostazioni/dati"));
  };

  test("una persona collegata riceve un file JSON con i suoi dati, da non conservare", async () => {
    const risposta = await chiama();
    expect(risposta.status).toBe(200);
    expect(risposta.headers.get("content-type")).toContain("application/json");
    expect(risposta.headers.get("content-disposition")).toMatch(/^attachment; filename="[^"]+\.json"$/);
    expect(risposta.headers.get("cache-control")).toContain("no-store");
    expect(await risposta.json()).toEqual(DATI);
    expect(chiamate).toEqual(["miei_dati"]);
  });

  test("chi non è collegato è mandato all'accesso, e torna alla pagina delle impostazioni", async () => {
    utente = null;
    const risposta = await chiama();
    expect(risposta.status).toBe(303);
    expect(risposta.headers.get("location")).toBe("http://127.0.0.1:3000/accedi?dopo=%2Fimpostazioni");
    expect(chiamate).toEqual([]);
  });

  test("se il database sbaglia risponde 500, senza dettagli", async () => {
    errore = { message: "dettaglio interno" };
    const risposta = await chiama();
    expect(risposta.status).toBe(500);
    expect(await risposta.text()).not.toContain("dettaglio");
  });
});
