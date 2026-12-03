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
