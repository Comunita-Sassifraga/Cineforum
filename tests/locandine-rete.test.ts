import { describe, expect, test, vi } from "vitest";
import { config } from "@/proxy";
import { daBase64, inBase64 } from "@/lib/locandine/base64";

const leggi = vi.fn();
vi.mock("@/lib/db/locandine", () => ({ leggiLocandina: (id: string) => leggi(id) }));

const FILM = "0b2f3a40-1c5d-4e6f-8a7b-9c0d1e2f3a4b";
const chiama = async (id: string) => {
  const { GET } = await import("@/app/locandina/[id]/route");
  return GET(new Request(`http://127.0.0.1:3000/locandina/${id}`), { params: Promise.resolve({ id }) });
};

describe("locandine servite dal nostro sito", () => {
  test("le immagini non passano dal controllo di sessione (nessuna chiamata a Supabase a ogni locandina)", () => {
    const regola = new RegExp(`^${config.matcher[0]}$`);
    expect(regola.test(`/locandina/${FILM}`)).toBe(false);
    expect(regola.test("/serata/" + FILM)).toBe(true);
    expect(regola.test("/")).toBe(true);
  });

  test("base64: andata e ritorno senza perdere byte, anche oltre il blocco di conversione", () => {
    const dati = Uint8Array.from({ length: 70_000 }, (_, i) => (i * 7) % 256);
    expect(daBase64(inBase64(dati))).toEqual(dati);
    expect(inBase64(new Uint8Array([0, 1, 2]))).toBe("AAEC");
  });

  test("serve l'immagine con il suo tipo e una cache di un giorno", async () => {
    leggi.mockResolvedValueOnce({ tipo: "image/png", dati: new Uint8Array([1, 2, 3]) });
    const r = await chiama(FILM);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("image/png");
    expect(r.headers.get("cache-control")).toBe("public, max-age=86400");
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await r.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });

  test("identificativo non valido o locandina assente: 404, senza interrogare il database se non serve", async () => {
    leggi.mockClear();
    expect((await chiama("../etc/passwd")).status).toBe(404);
    expect(leggi).not.toHaveBeenCalled();
    leggi.mockResolvedValueOnce(null);
    expect((await chiama(FILM)).status).toBe(404);
  });
});
