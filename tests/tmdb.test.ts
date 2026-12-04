import { describe, expect, test } from "vitest";
import {
  cercaFilmTmdb, dettagliFilmTmdb, scaricaLocandinaDaTmdb, scaricaLocandinaPerId, type FetchLike,
} from "@/lib/locandine/tmdb";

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
  test("cerca per titolo e anno e scarica la prima locandina in larghezza 500", async () => {
    const { fetchFinto, chiamate } = finto();
    const r = await scaricaLocandinaDaTmdb({ titolo: "Siccità", anno: 2022, chiave: "k".repeat(32) }, fetchFinto);
    expect(r).toEqual({ tipo: "image/jpeg", dati: PNG });
    const ricerca = new URL(chiamate[0].url);
    expect(ricerca.searchParams.get("query")).toBe("Siccità");
    expect(ricerca.searchParams.get("year")).toBe("2022");
    expect(ricerca.searchParams.get("api_key")).toBe("k".repeat(32));
    expect(chiamate[1].url).toBe("https://image.tmdb.org/t/p/w500/abc.jpg");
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

/** Un TMDB finto che risponde in base all'indirizzo. */
const rispondi = (tabella: Record<string, unknown>): { fetchFinto: FetchLike; chiamate: string[] } => {
  const chiamate: string[] = [];
  return {
    chiamate,
    fetchFinto: async (url) => {
      const u = new URL(String(url));
      chiamate.push(String(url));
      const corpo = tabella[u.pathname];
      if (corpo === undefined) return new Response("{}", { status: 404 });
      if (corpo instanceof Uint8Array) return new Response(corpo as BodyInit, { headers: { "content-type": "image/jpeg" } });
      return new Response(JSON.stringify(corpo));
    },
  };
};

describe("ricerca di film su TMDB", () => {
  test("restituisce al più 6 risultati con id, titolo, titolo originale e anno", async () => {
    const results = Array.from({ length: 9 }, (_, i) => ({
      id: 100 + i, title: `Film ${i}`, original_title: `Orig ${i}`, release_date: `${2000 + i}-05-01`, poster_path: "/p.jpg",
    }));
    results[1].release_date = "";
    const { fetchFinto, chiamate } = rispondi({ "/3/search/movie": { results } });
    const r = await cercaFilmTmdb({ query: "film", chiave: "k" }, fetchFinto);
    expect(r).toHaveLength(6);
    expect(r[0]).toEqual({ id: 100, titolo: "Film 0", titoloOriginale: "Orig 0", anno: 2000 });
    expect(r[1].anno).toBeNull();
    const url = new URL(chiamate[0]);
    expect(url.searchParams.get("query")).toBe("film");
    expect(url.searchParams.get("year")).toBeNull();
    expect(url.searchParams.get("language")).toBe("it-IT");
  });

  test("con l'anno lo passa a TMDB; senza chiave, con testo vuoto o con errori restituisce []", async () => {
    const { fetchFinto, chiamate } = rispondi({ "/3/search/movie": { results: [] } });
    await cercaFilmTmdb({ query: "x", anno: 1998, chiave: "k" }, fetchFinto);
    expect(new URL(chiamate[0]).searchParams.get("year")).toBe("1998");
    expect(await cercaFilmTmdb({ query: "x", chiave: undefined }, fetchFinto)).toEqual([]);
    expect(await cercaFilmTmdb({ query: "   ", chiave: "k" }, fetchFinto)).toEqual([]);
    expect(await cercaFilmTmdb({ query: "x", chiave: "k" }, rispondi({}).fetchFinto)).toEqual([]);
    expect(await cercaFilmTmdb({ query: "x", chiave: "k" }, async () => { throw new Error("rete"); })).toEqual([]);
  });
});

describe("dettagli di un film su TMDB", () => {
  const scheda = {
    id: 5, title: "Siccità", release_date: "2022-09-29", overview: "  Roma senza pioggia.  ", poster_path: "/s.jpg",
    production_countries: [{ iso_3166_1: "IT" }, { iso_3166_1: "FR" }],
    credits: { crew: [
      { job: "Producer", name: "Qualcuno" },
      { job: "Director", name: "Paolo Virzì" },
      { job: "Director", name: "Altra Persona" },
      { job: "Director", name: "Paolo Virzì" },
    ] },
  };

  test("titolo, anno, paesi in italiano, trama ripulita e locandina", async () => {
    const { fetchFinto, chiamate } = rispondi({ "/3/movie/5": scheda });
    const d = await dettagliFilmTmdb({ id: 5, chiave: "k" }, fetchFinto);
    expect(d).toEqual({ id: 5, titolo: "Siccità", anno: 2022, paese: "Italia / Francia", trama: "Roma senza pioggia.", percorsoLocandina: "/s.jpg", regista: "Paolo Virzì e Altra Persona" });
    expect(new URL(chiamate[0]).searchParams.get("language")).toBe("it-IT");
    expect(new URL(chiamate[0]).searchParams.get("append_to_response")).toBe("credits");
  });

  const contaParole = (s: string) => s.trim().split(/\s+/).length;

  test("la trama si accorcia a 50 parole, su una frase se c'è", async () => {
    const lunga = "Una frase abbastanza lunga e spezzata in molte parole. ".repeat(20);
    const { fetchFinto } = rispondi({ "/3/movie/5": { ...scheda, overview: lunga } });
    const d = await dettagliFilmTmdb({ id: 5, chiave: "k" }, fetchFinto);
    expect(contaParole(d!.trama!)).toBeLessThanOrEqual(50);
    expect(d!.trama!.endsWith(".")).toBe(true);
  });

  test("senza frasi a cui appoggiarsi la trama si taglia a 50 parole intere con i puntini", async () => {
    const lunga = Array.from({ length: 120 }, (_, i) => `parola${i}`).join(" ");
    const { fetchFinto } = rispondi({ "/3/movie/5": { ...scheda, overview: lunga } });
    const d = await dettagliFilmTmdb({ id: 5, chiave: "k" }, fetchFinto);
    expect(contaParole(d!.trama!)).toBe(50);
    expect(d!.trama!.endsWith("parola49…")).toBe(true);
  });

  test("una trama già entro le 50 parole resta com'è", async () => {
    const giusta = Array.from({ length: 50 }, (_, i) => `p${i}`).join(" ");
    const { fetchFinto } = rispondi({ "/3/movie/5": { ...scheda, overview: giusta } });
    const d = await dettagliFilmTmdb({ id: 5, chiave: "k" }, fetchFinto);
    expect(d!.trama).toBe(giusta);
  });

  test("senza trama, paesi o data i campi restano vuoti; senza anno non c'è scheda", async () => {
    const vuota = { id: 6, title: "Muto", release_date: "1999-01-01", overview: "", poster_path: null, production_countries: [] };
    const d = await dettagliFilmTmdb({ id: 6, chiave: "k" }, rispondi({ "/3/movie/6": vuota }).fetchFinto);
    expect(d).toEqual({ id: 6, titolo: "Muto", anno: 1999, paese: undefined, trama: undefined, percorsoLocandina: undefined, regista: undefined });
    const senzaData = await dettagliFilmTmdb({ id: 7, chiave: "k" }, rispondi({ "/3/movie/7": { ...vuota, id: 7, release_date: "" } }).fetchFinto);
    expect(senzaData).toBeNull();
  });

  test("senza chiave, id sbagliato o errore: null", async () => {
    expect(await dettagliFilmTmdb({ id: 5, chiave: undefined }, rispondi({}).fetchFinto)).toBeNull();
    expect(await dettagliFilmTmdb({ id: 5, chiave: "k" }, rispondi({}).fetchFinto)).toBeNull();
    expect(await dettagliFilmTmdb({ id: -1, chiave: "k" }, rispondi({}).fetchFinto)).toBeNull();
  });
});

describe("locandina di un film di cui si conosce l'id", () => {
  test("legge la scheda e scarica la locandina in larghezza 500", async () => {
    const { fetchFinto, chiamate } = rispondi({
      "/3/movie/5": { id: 5, title: "S", release_date: "2022-01-01", poster_path: "/s.jpg", production_countries: [] },
      "/t/p/w500/s.jpg": PNG,
    });
    const r = await scaricaLocandinaPerId({ id: 5, chiave: "k" }, fetchFinto);
    expect(r).toEqual({ tipo: "image/jpeg", dati: PNG });
    expect(chiamate[1]).toBe("https://image.tmdb.org/t/p/w500/s.jpg");
  });
});
