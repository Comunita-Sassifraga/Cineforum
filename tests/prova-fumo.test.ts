import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, test } from "vitest";
import { controlla, CONTROLLI } from "@/strumenti/prova-fumo.mjs";

let server: Server | undefined;
afterEach(() => server?.close());
const avvia = async (stato: number, corpo: string) => {
  server = createServer((_q, r) => r.writeHead(stato).end(corpo));
  await new Promise<void>((ok) => server!.listen(0, "127.0.0.1", ok));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
};
const CONTROLLO = { percorso: "/", stato: 200, contiene: "Film Club" };

describe("prova di fumo", () => {
  test("passa quando stato e testo sono quelli attesi", async () => {
    expect(await controlla(await avvia(200, "Sassifraga Film Club"), CONTROLLO)).toMatchObject({ ok: true });
  });
  test("fallisce per lo stato sbagliato", async () => {
    expect(await controlla(await avvia(500, "Film Club"), CONTROLLO)).toMatchObject({ ok: false });
  });
  test("fallisce per una pagina che risponde 200 ma è vuota", async () => {
    expect(await controlla(await avvia(200, ""), CONTROLLO)).toMatchObject({ ok: false });
  });
  test("fallisce, senza lanciare, se il sito non risponde", async () => {
    expect(await controlla("http://127.0.0.1:1", CONTROLLO)).toMatchObject({ ok: false });
  });
  test("fallisce se la risposta è troppo lenta", async () => {
    expect(await controlla(await avvia(200, "Film Club"), { ...CONTROLLO, maxMs: -1 })).toMatchObject({ ok: false });
  });
  test("controlla che le porte chiuse restino chiuse", () => {
    expect(CONTROLLI).toContainEqual(expect.objectContaining({ percorso: "/api/mestieri/pulizie", stato: 401 }));
  });
});
