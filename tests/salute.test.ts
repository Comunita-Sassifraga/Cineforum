import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

describe("/api/salute", () => {
  let errore: unknown;
  beforeEach(() => {
    errore = null;
    vi.resetModules();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.doMock("@/lib/db/servizio", () => ({
      clientDiServizio: () => ({
        from: () => ({ select: () => ({ limit: () => ({ abortSignal: async () => ({ error: errore }) }) }) }),
      }),
    }));
  });
  afterEach(() => {
    vi.doUnmock("@/lib/db/servizio");
    vi.restoreAllMocks();
  });
  const chiama = async () => (await import("@/app/api/salute/route")).GET();

  test("con il database raggiungibile risponde 200, da non conservare", async () => {
    const r = await chiama();
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(await r.json()).toEqual({ ok: true });
  });

  test("con il database in errore risponde 503 senza dire perché", async () => {
    errore = { message: "permission denied for table serate", code: "42501" };
    const r = await chiama();
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ ok: false });
  });
});
