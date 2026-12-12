import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { rifiutaSenzaSegreto } from "@/lib/mestieri";

const richiesta = (intestazione?: string) =>
  new Request("http://127.0.0.1:3000/api/mestieri/pulizie", {
    headers: intestazione ? { authorization: intestazione } : {},
  });

describe("porta dei mestieri automatici", () => {
  beforeEach(() => vi.stubEnv("CRON_SECRET", "segreto-di-prova"));
  afterEach(() => vi.unstubAllEnvs());

  test("senza intestazione risponde 401", () => {
    expect(rifiutaSenzaSegreto(richiesta())?.status).toBe(401);
  });

  test("con un segreto sbagliato, anche della stessa lunghezza, risponde 401", () => {
    expect(rifiutaSenzaSegreto(richiesta("Bearer segreto-di-provo"))?.status).toBe(401);
    expect(rifiutaSenzaSegreto(richiesta("Bearer corto"))?.status).toBe(401);
  });

  test("senza il prefisso Bearer risponde 401", () => {
    expect(rifiutaSenzaSegreto(richiesta("segreto-di-prova"))?.status).toBe(401);
  });

  test("con il segreto giusto lascia passare", () => {
    expect(rifiutaSenzaSegreto(richiesta("Bearer segreto-di-prova"))).toBeUndefined();
  });

  test("se CRON_SECRET non è impostato lancia, non lascia passare nessuno", () => {
    vi.stubEnv("CRON_SECRET", "");
    expect(() => rifiutaSenzaSegreto(richiesta("Bearer qualcosa"))).toThrow(/CRON_SECRET/);
  });
});

describe("pulizia notturna", () => {
  const chiamate: { nome: string; argomenti: unknown }[] = [];
  let rispostaDi: (nome: string) => { data: unknown; error: unknown };

  beforeEach(async () => {
    chiamate.length = 0;
    rispostaDi = (nome) => ({ data: nome === "pulisci_accessi_incompleti" ? 3 : 2, error: null });
    vi.stubEnv("CRON_SECRET", "segreto-di-prova");
    vi.resetModules();
    vi.doMock("@/lib/db/schede", () => ({ completaIdTmdb: async () => 4 }));
    vi.doMock("@/lib/db/servizio", () => ({
      clientDiServizio: () => ({
        rpc: async (nome: string, argomenti: unknown) => {
          chiamate.push({ nome, argomenti });
          return rispostaDi(nome);
        },
      }),
    }));
  });
  afterEach(() => {
    vi.doUnmock("@/lib/db/servizio");
    vi.doUnmock("@/lib/db/schede");
    vi.unstubAllEnvs();
  });

  const lancia = async () => {
    const { GET } = await import("@/app/api/mestieri/pulizie/route");
    return GET(richiesta("Bearer segreto-di-prova"));
  };

  test("toglie gli accessi mai completati e gli account inattivi da 24 mesi, e risponde solo con i conteggi", async () => {
    const risposta = await lancia();
    expect(risposta.status).toBe(200);
    expect(await risposta.json()).toEqual({ ok: true, rimossi: 3, inattivi: 2, schede: 4 });
    expect(chiamate).toEqual([
      { nome: "pulisci_accessi_incompleti", argomenti: { p_ore: 24 } },
      { nome: "pulisci_account_inattivi", argomenti: { p_mesi: 24 } },
    ]);
  });

  test("se la pulizia degli account inattivi fallisce risponde 500, senza dettagli", async () => {
    rispostaDi = (nome) =>
      nome === "pulisci_account_inattivi" ? { data: null, error: { message: "dettaglio interno" } } : { data: 1, error: null };
    const risposta = await lancia();
    expect(risposta.status).toBe(500);
    expect(JSON.stringify(await risposta.json())).not.toContain("dettaglio");
  });

  test("se fallisce la prima pulizia, non lancia la seconda", async () => {
    rispostaDi = () => ({ data: null, error: { message: "x" } });
    const risposta = await lancia();
    expect(risposta.status).toBe(500);
    expect(chiamate.map((c) => c.nome)).toEqual(["pulisci_accessi_incompleti"]);
  });
});

describe("avvisi delle serate", () => {
  const dipendenzeFinte = { chiamate: 0 };
  beforeEach(() => {
    dipendenzeFinte.chiamate = 0;
    vi.stubEnv("CRON_SECRET", "segreto-di-prova");
    vi.resetModules();
    vi.doMock("@/lib/avvisi", () => ({
      inviaAvvisi: async () => {
        dipendenzeFinte.chiamate += 1;
        return { serate: 1, inviati: 4, falliti: 1 };
      },
    }));
    vi.doMock("@/lib/db/avvisi", () => ({ dipendenzeReali: () => ({}) }));
  });
  afterEach(() => {
    vi.doUnmock("@/lib/avvisi");
    vi.doUnmock("@/lib/db/avvisi");
    vi.unstubAllEnvs();
  });

  const chiama = async (intestazione?: string) => {
    const { GET } = await import("@/app/api/mestieri/avvisi/route");
    return GET(new Request("http://127.0.0.1:3000/api/mestieri/avvisi", { headers: intestazione ? { authorization: intestazione } : {} }));
  };

  test("senza il segreto risponde 401 e non scrive a nessuno", async () => {
    expect((await chiama()).status).toBe(401);
    expect(dipendenzeFinte.chiamate).toBe(0);
  });

  test("con il segreto risponde solo con i conteggi", async () => {
    const risposta = await chiama("Bearer segreto-di-prova");
    expect(risposta.status).toBe(200);
    expect(await risposta.json()).toEqual({ ok: true, serate: 1, inviati: 4, falliti: 1 });
  });
});
