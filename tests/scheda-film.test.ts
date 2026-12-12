import { describe, expect, test } from "vitest";
import { linkScheda } from "@/lib/scheda-film";
import { cercaIdTmdb, type FetchLike } from "@/lib/locandine/tmdb";
import { admin, come } from "./setup/db";

describe("link alla scheda approfondita di un film", () => {
  test("con l'id di TMDB porta alla scheda del film, nella lingua di chi legge", () => {
    const film = { link: null, tmdbId: 603, titolo: "Matrix" };
    expect(linkScheda(film, "it")).toBe("https://www.themoviedb.org/movie/603?language=it-IT");
    expect(linkScheda(film, "en")).toBe("https://www.themoviedb.org/movie/603?language=en-US");
    expect(linkScheda(film, "fr")).toBe("https://www.themoviedb.org/movie/603?language=fr-FR");
    expect(linkScheda(film, "es")).toBe("https://www.themoviedb.org/movie/603?language=es-ES");
  });

  test("un link messo a mano dall'amministrazione ha la precedenza", () => {
    expect(linkScheda({ link: "https://example.org/scheda", tmdbId: 603, titolo: "Matrix" }, "it"))
      .toBe("https://example.org/scheda");
  });

  test("senza id porta alla ricerca su TMDB per titolo, ben codificato", () => {
    const url = new URL(linkScheda({ link: null, tmdbId: null, titolo: "Belle & Sebastien" }, "it"));
    expect(url.origin + url.pathname).toBe("https://www.themoviedb.org/search/movie");
    expect(url.searchParams.get("query")).toBe("Belle & Sebastien");
    expect(url.searchParams.get("language")).toBe("it-IT");
  });

  test("un link a mano che non è http(s) non si usa", () => {
    expect(linkScheda({ link: "javascript:alert(1)", tmdbId: 7, titolo: "X" }, "it"))
      .toBe("https://www.themoviedb.org/movie/7?language=it-IT");
  });
});

describe("id di TMDB per titolo e anno", () => {
  const fintoTmdb = (risultati: unknown[]): { fetchFn: FetchLike; url: string[] } => {
    const url: string[] = [];
    return {
      url,
      fetchFn: async (u) => {
        url.push(String(u));
        return new Response(JSON.stringify({ results: risultati }), { status: 200 });
      },
    };
  };

  test("prende il primo risultato della ricerca con l'anno", async () => {
    const { fetchFn, url } = fintoTmdb([{ id: 42, title: "Siccità", release_date: "2022-09-29" }, { id: 7, title: "Altro" }]);
    expect(await cercaIdTmdb({ titolo: "Siccità", anno: 2022, chiave: "k".repeat(32) }, fetchFn)).toBe(42);
    expect(new URL(url[0]).searchParams.get("year")).toBe("2022");
  });

  test("senza chiave o senza risultati: null", async () => {
    expect(await cercaIdTmdb({ titolo: "X", anno: 2000, chiave: undefined }, fintoTmdb([{ id: 1, title: "X" }]).fetchFn)).toBeNull();
    expect(await cercaIdTmdb({ titolo: "X", anno: 2000, chiave: "k".repeat(32) }, fintoTmdb([]).fetchFn)).toBeNull();
  });
});

describe("film_pubblici espone l'id di TMDB", () => {
  test("chiunque legge tmdb_id dei film approvati", async () => {
    await admin("update public.film set tmdb_id = 338766 where titolo = 'Siccità'");
    const righe = await come("anon", null, (q) =>
      q<{ tmdb_id: number | null }>("select tmdb_id from public.film_pubblici where titolo = 'Siccità'"),
    );
    expect(righe[0].tmdb_id).toBe(338766);
    await admin("update public.film set tmdb_id = null where titolo = 'Siccità'");
  });
});
