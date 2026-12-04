import { describe, expect, test } from "vitest";
import { scaricaLocandinaDaTmdb, type FetchLike } from "@/lib/locandine/tmdb";

const PNG = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);

type Chiamata = { url: string; auth: string | null };

/** Un finto TMDB: risponde alla ricerca e all'immagine, ricorda cosa gli è stato chiesto. */
function finto(opzioni: { risultati?: unknown[]; statoRicerca?: number; tipoImmagine?: string; statoImmagine?: number } = {}) {
  const chiamate: Chiamata[] = [];
  const fetchFinto: FetchLike = async (url, init) => {
    const u = String(url);
    chiamate.push({ url: u, auth: new Headers(init?.headers).get("authorization") });
    if (u.startsWith("https://api.themoviedb.org/3/search/movie")) {
      return new Response(JSON.stringify({ results: opzioni.risultati ?? [{ poster_path: "/abc.jpg" }] }), {
        status: opzioni.statoRicerca ?? 200,
      });
    }
    if (u.startsWith("https://image.tmdb.org/t/p/")) {
      return new Response(PNG, {
        status: opzioni.statoImmagine ?? 200,
        headers: { "content-type": opzioni.tipoImmagine ?? "image/jpeg" },
      });
    }
    throw new Error(`richiesta inattesa: ${u}`);
  };
  return { fetchFinto, chiamate };
}

describe("locandina da TMDB", () => {
  test("cerca per titolo e anno e scarica la prima locandina in larghezza 342", async () => {
    const { fetchFinto, chiamate } = finto();
    const r = await scaricaLocandinaDaTmdb({ titolo: "Siccità", anno: 2022, chiave: "k".repeat(32) }, fetchFinto);
    expect(r).toEqual({ tipo: "image/jpeg", dati: PNG });
    const ricerca = new URL(chiamate[0].url);
    expect(ricerca.searchParams.get("query")).toBe("Siccità");
    expect(ricerca.searchParams.get("year")).toBe("2022");
    expect(ricerca.searchParams.get("api_key")).toBe("k".repeat(32));
    expect(chiamate[1].url).toBe("https://image.tmdb.org/t/p/w342/abc.jpg");
  });

  test("un token lungo (v4) va nell'intestazione, non nell'indirizzo", async () => {
    const { fetchFinto, chiamate } = finto();
    const token = "eyJ" + "a".repeat(200);
    await scaricaLocandinaDaTmdb({ titolo: "X", anno: 2000, chiave: token }, fetchFinto);
    expect(chiamate[0].auth).toBe(`Bearer ${token}`);
    expect(chiamate[0].url).not.toContain(token);
  });

  test("senza chiave non chiama nessuno e restituisce null", async () => {
    const { fetchFinto, chiamate } = finto();
    expect(await scaricaLocandinaDaTmdb({ titolo: "X", anno: 2000, chiave: undefined }, fetchFinto)).toBeNull();
    expect(chiamate).toEqual([]);
  });

  test("nessun risultato, o risultato senza locandina: null", async () => {
    expect(await scaricaLocandinaDaTmdb({ titolo: "X", anno: 1, chiave: "k" }, finto({ risultati: [] }).fetchFinto)).toBeNull();
    expect(
      await scaricaLocandinaDaTmdb({ titolo: "X", anno: 1, chiave: "k" }, finto({ risultati: [{ poster_path: null }] }).fetchFinto),
    ).toBeNull();
  });

  test("errore di TMDB, rete caduta o immagine non valida: null, mai un'eccezione", async () => {
    expect(await scaricaLocandinaDaTmdb({ titolo: "X", anno: 1, chiave: "k" }, finto({ statoRicerca: 401 }).fetchFinto)).toBeNull();
    expect(await scaricaLocandinaDaTmdb({ titolo: "X", anno: 1, chiave: "k" }, finto({ statoImmagine: 404 }).fetchFinto)).toBeNull();
    expect(await scaricaLocandinaDaTmdb({ titolo: "X", anno: 1, chiave: "k" }, finto({ tipoImmagine: "text/html" }).fetchFinto)).toBeNull();
    const rotto: FetchLike = async () => {
      throw new Error("rete caduta");
    };
    expect(await scaricaLocandinaDaTmdb({ titolo: "X", anno: 1, chiave: "k" }, rotto)).toBeNull();
  });
});
