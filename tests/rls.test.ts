import { SEDE_NOME } from "@/config/cineforum";
import { describe, expect, test } from "vitest";
import { admin, come, creaUtente, emailUnica } from "./setup/db";

const COLONNA_CHIAVE: Record<string, string> = {
  serate: "id",
  film: "id",
  voti_serata: "utente_id",
  codici_presenza: "serata_id",
  presenze: "utente_id",
  valutazioni: "utente_id",
  tentativi_codice: "utente_id",
  locandine: "film_id",
};
const TABELLE = Object.keys(COLONNA_CHIAVE);

async function primaSerataEFilm() {
  const [serata] = await admin<{ id: string }>("select id from public.serate order by data limit 1");
  const [film] = await admin<{ id: string }>(
    "select id from public.film where stato = 'approvato' order by ordine_iniziale limit 1",
  );
  return { serata: serata.id, film: film.id };
}

describe("permessi sulle tabelle", () => {
  test.each(["anon", "authenticated"] as const)(
    "%s non legge né scrive nessuna tabella",
    async (ruolo) => {
      const id = ruolo === "anon" ? null : await creaUtente(emailUnica("rls"));
      for (const tabella of TABELLE) {
        await expect(
          come(ruolo, id, (q) => q(`select * from public.${tabella}`)),
          `select ${tabella}`,
        ).rejects.toThrow(/permission denied/);
        await expect(
          come(ruolo, id, (q) => q(`delete from public.${tabella}`)),
          `delete ${tabella}`,
        ).rejects.toThrow(/permission denied/);
        await expect(
          come(ruolo, id, (q) => q(`update public.${tabella} set ${COLONNA_CHIAVE[tabella]} = ${COLONNA_CHIAVE[tabella]} where false`)),
          `update ${tabella}`,
        ).rejects.toThrow(/permission denied/);
      }
    },
  );

  // Su Supabase i progetti nuovi non danno più da soli alla chiave segreta
  // (ruolo service_role) i permessi sulle tabelle create da una migrazione:
  // senza una concessione esplicita ogni lettura del calendario fallisce con
  // "permission denied". Il controllo guarda i permessi veri, non il bypass RLS.
  test("service_role ha permessi espliciti su tutte le tabelle e viste pubbliche", async () => {
    const oggetti = [...TABELLE, "serate_pubbliche", "film_pubblici", "conteggi_voti_serata", "classifica_pubblica"];
    for (const o of oggetti) {
      const [r] = await admin<{ ok: boolean }>(
        "select has_table_privilege('service_role', $1, 'select') as ok",
        [`public.${o}`],
      );
      expect(r.ok, `select su ${o}`).toBe(true);
    }
    for (const o of TABELLE) {
      const [r] = await admin<{ ok: boolean }>(
        "select has_table_privilege('service_role', $1, 'insert') and has_table_privilege('service_role', $1, 'update') and has_table_privilege('service_role', $1, 'delete') as ok",
        [`public.${o}`],
      );
      expect(r.ok, `insert/update/delete su ${o}`).toBe(true);
    }
  });

  test("tutte le tabelle hanno la RLS attiva", async () => {
    const righe = await admin<{ relname: string; relrowsecurity: boolean }>(
      "select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relname = any($1)",
      [TABELLE],
    );
    expect(righe).toHaveLength(TABELLE.length);
    for (const r of righe) expect(r.relrowsecurity, r.relname).toBe(true);
  });
});

describe("viste pubbliche", () => {
  test("film_pubblici non mostra i film in_attesa e non rivela proposto_da", async () => {
    const proponente = await creaUtente(emailUnica("proponente"));
    await admin(
      `insert into public.film (titolo, anno, paese, motivazione, categoria, stato, proposto_da, mostra_nome, ordine_iniziale)
       values ('Film in attesa di prova', 2020, 'Italia', 'prova', 'mondo', 'in_attesa', $1, true, 900)`,
      [proponente],
    );
    const colonne = await admin<{ column_name: string }>(
      "select column_name from information_schema.columns where table_schema = 'public' and table_name = 'film_pubblici'",
    );
    expect(colonne.map((c) => c.column_name)).not.toContain("proposto_da");
    expect(colonne.map((c) => c.column_name)).not.toContain("stato");

    const visti = await come("anon", null, (q) =>
      q<{ titolo: string }>("select titolo from public.film_pubblici"),
    );
    expect(visti.map((f) => f.titolo)).not.toContain("Film in attesa di prova");
    // I dieci film iniziali ci sono tutti; altri file di test possono averne aggiunti.
    expect(visti.length).toBeGreaterThanOrEqual(10);
    expect(visti.map((f) => f.titolo)).toEqual(expect.arrayContaining(["Persepolis", "Nausicaä della Valle del vento", "Siccità"]));
  });

  test("il 3 marzo è la serata di Siccità, a cura di Altra quota APS; il 12 maggio c'è Le otto montagne", async () => {
    const serata = (data: string) =>
      come("anon", null, (q) =>
        q<{ a_cura_di: string | null; votabile: boolean; titolo: string | null }>(
          `select s.a_cura_di, s.votabile, f.titolo from public.serate_pubbliche s
           left join public.film_pubblici f on f.id = s.film_assegnato_id where s.data = $1`,
          [data],
        ),
      );
    expect(await serata("2027-03-03")).toEqual([{ a_cura_di: "Altra quota APS", votabile: false, titolo: "Siccità" }]);
    expect(await serata("2027-05-12")).toEqual([{ a_cura_di: null, votabile: false, titolo: "Le otto montagne" }]);
  });

  test("i film iniziali e Siccità hanno il regista", async () => {
    const righe = await come("anon", null, (q) =>
      q<{ titolo: string; regista: string | null }>("select titolo, regista from public.film_pubblici"),
    );
    const registi = Object.fromEntries(righe.map((r) => [r.titolo, r.regista]));
    expect(registi["Siccità"]).toBe("Paolo Virzì");
    expect(registi["Il vento fa il suo giro"]).toBe("Giorgio Diritti");
    for (const titolo of ["Io capitano", "Kirikù e la strega Karabà", "Le otto montagne", "Persepolis",
      "Il mio vicino Totoro", "Wadjda", "Cafarnao", "Nausicaä della Valle del vento",
      "Into the Wild - Nelle terre selvagge", "Nuovo cinema Paradiso", "Lazzaro felice", "Flow",
      "Il sale della terra", "Mediterraneo"]) {
      expect(registi[titolo], titolo).toBeTruthy();
    }
  });

  test("tutte le serate si tengono al Teatro comunale di Ronco Canavese", async () => {
    const luoghi = await come("anon", null, (q) =>
      q<{ luogo: string | null }>("select distinct luogo from public.serate_pubbliche where data < '2028-01-01'"),
    );
    expect(luoghi).toEqual([{ luogo: SEDE_NOME }]);
  });

  test("le ultime tre serate sono votabili: Il dottor Stranamore, E.T., La vita è bella restano il film di partenza", async () => {
    const righe = await come("anon", null, (q) =>
      q<{ data: string; votabile: boolean; titolo: string | null; regista: string | null }>(
        `select to_char(s.data,'YYYY-MM-DD') as data, s.votabile, f.titolo, f.regista
         from public.serate_pubbliche s left join public.film_pubblici f on f.id = s.film_assegnato_id
         where s.data in ('2027-05-26', '2027-06-09', '2027-06-23') order by s.data`,
      ),
    );
    expect(righe).toEqual([
      { data: "2027-05-26", votabile: true, titolo: "Il dottor Stranamore", regista: "Stanley Kubrick" },
      { data: "2027-06-09", votabile: true, titolo: "E.T. l'extra-terrestre", regista: "Steven Spielberg" },
      { data: "2027-06-23", votabile: true, titolo: "La vita è bella", regista: "Roberto Benigni" },
    ]);
  });

  test("in gara Nausicaä e Into the Wild al posto di Heidi e Timbuktu, più cinque film da votare", async () => {
    const righe = await come("anon", null, (q) =>
      q<{ titolo: string; regista: string | null }>("select titolo, regista from public.film_pubblici"),
    );
    const titoli = righe.map((r) => r.titolo);
    expect(titoli).toEqual(expect.arrayContaining([
      "Nausicaä della Valle del vento", "Into the Wild - Nelle terre selvagge", "Nuovo cinema Paradiso",
      "Lazzaro felice", "Flow", "Il sale della terra", "Mediterraneo",
      "Il vento fa il suo giro", "Io capitano", "Kirikù e la strega Karabà", "Persepolis",
      "Il mio vicino Totoro", "Wadjda", "Cafarnao",
    ]));
    expect(titoli).not.toContain("Heidi");
    expect(titoli).not.toContain("Timbuktu");
    expect(righe.find((r) => r.titolo === "Nausicaä della Valle del vento")?.regista).toBe("Hayao Miyazaki");

    // Tutti i nuovi sono in gara: nessuno è assegnato a una serata fissa.
    const fissi = await admin<{ titolo: string }>(
      `select f.titolo from public.film f join public.serate s on s.film_assegnato_id = f.id
       where s.a_cura_di is not null or not s.votabile`,
    );
    for (const titolo of ["Nausicaä della Valle del vento", "Into the Wild - Nelle terre selvagge", "Nuovo cinema Paradiso",
      "Lazzaro felice", "Flow", "Il sale della terra", "Mediterraneo"]) {
      expect(fissi.map((f) => f.titolo)).not.toContain(titolo);
    }
  });

  test("la locandina sparisce col film e si salva una sola volta per film", async () => {
    const [{ id }] = await admin<{ id: string }>(
      `insert into public.film (titolo, anno, paese, motivazione, categoria, stato)
       values ('Film con locandina', 2000, 'Italia', 'prova', 'mondo', 'approvato') returning id`,
    );
    await admin("insert into public.locandine (film_id, tipo, dati) values ($1, 'image/jpeg', 'AAEC')", [id]);
    await expect(
      admin("insert into public.locandine (film_id, tipo, dati) values ($1, 'image/jpeg', 'AAEC')", [id]),
    ).rejects.toThrow();
    await expect(
      admin("insert into public.locandine (film_id, tipo, dati) values ($1, 'text/html', 'AAEC')", [id]),
    ).rejects.toThrow();
    await admin("delete from public.film where id = $1", [id]);
    const rimaste = await admin("select 1 from public.locandine where film_id = $1", [id]);
    expect(rimaste).toHaveLength(0);
  });

  test("il nome del proponente compare solo se ha scelto di mostrarlo", async () => {
    const id = await creaUtente(emailUnica("nome"));
    await admin("update public.utenti set nome_pubblico = 'Maria' where id = $1", [id]);
    for (const [titolo, mostra] of [["Con nome", true], ["Senza nome", false]] as const) {
      await admin(
        `insert into public.film (titolo, anno, paese, motivazione, categoria, stato, proposto_da, mostra_nome, ordine_iniziale)
         values ($1, 2021, 'Spagna', 'prova', 'mondo', 'approvato', $2, $3, 901)`,
        [titolo, id, mostra],
      );
    }
    const righe = await come("anon", null, (q) =>
      q<{ titolo: string; nome_proponente: string | null }>(
        "select titolo, nome_proponente from public.film_pubblici where titolo in ('Con nome','Senza nome') order by titolo",
      ),
    );
    expect(righe).toEqual([
      { titolo: "Con nome", nome_proponente: "Maria" },
      { titolo: "Senza nome", nome_proponente: null },
    ]);
  });

  test("conteggi_voti_serata non rivela chi ha votato", async () => {
    const { serata, film } = await primaSerataEFilm();
    const id = await creaUtente(emailUnica("votante"));
    await admin("insert into public.voti_serata (utente_id, serata_id, film_id) values ($1,$2,$3)", [id, serata, film]);
    const colonne = await admin<{ column_name: string }>(
      "select column_name from information_schema.columns where table_schema = 'public' and table_name = 'conteggi_voti_serata' order by column_name",
    );
    expect(colonne.map((c) => c.column_name)).toEqual(["film_id", "serata_id", "voti"]);
    const righe = await come("anon", null, (q) =>
      q<{ voti: string }>("select voti from public.conteggi_voti_serata where serata_id = $1 and film_id = $2", [serata, film]),
    );
    expect(Number(righe[0].voti)).toBeGreaterThanOrEqual(1);
  });

  test("classifica_pubblica non rivela le valutazioni singole", async () => {
    const colonne = await admin<{ column_name: string }>(
      "select column_name from information_schema.columns where table_schema = 'public' and table_name = 'classifica_pubblica' order by column_name",
    );
    expect(colonne.map((c) => c.column_name)).toEqual(["film_id", "media", "valutazioni"]);
    await expect(
      come("anon", null, (q) => q("select * from public.valutazioni")),
    ).rejects.toThrow(/permission denied/);
    const { serata, film } = await primaSerataEFilm();
    const a = await creaUtente(emailUnica("v1"));
    const b = await creaUtente(emailUnica("v2"));
    for (const [u, voto] of [[a, 6], [b, 9]] as const) {
      await admin("insert into public.valutazioni (utente_id, serata_id, film_id, voto) values ($1,$2,$3,$4)", [u, serata, film, voto]);
    }
    const [riga] = await come("anon", null, (q) =>
      q<{ media: string; valutazioni: string }>("select media, valutazioni from public.classifica_pubblica where film_id = $1", [film]),
    );
    // Gli altri file di prova votano lo stesso film nello stesso database:
    // il confronto è con ciò che le valutazioni contengono davvero, non con
    // un numero fisso.
    const [vero] = await admin<{ media: string; valutazioni: string }>(
      "select avg(voto) as media, count(*) as valutazioni from public.valutazioni where film_id = $1",
      [film],
    );
    expect(Number(riga.valutazioni)).toBe(Number(vero.valutazioni));
    expect(Number(riga.valutazioni)).toBeGreaterThanOrEqual(2);
    expect(Number(riga.media)).toBeCloseTo(Number(vero.media), 5);
  });
});

describe("vincoli", () => {
  test("un'unica riga di voto per (utente, serata)", async () => {
    const { serata, film } = await primaSerataEFilm();
    const altro = (await admin<{ id: string }>("select id from public.film where id <> $1 limit 1", [film]))[0].id;
    const id = await creaUtente(emailUnica("doppio"));
    await admin("insert into public.voti_serata (utente_id, serata_id, film_id) values ($1,$2,$3)", [id, serata, film]);
    await expect(
      admin("insert into public.voti_serata (utente_id, serata_id, film_id) values ($1,$2,$3)", [id, serata, altro]),
    ).rejects.toThrow(/duplicate key|unique/);
  });

  test("la valutazione sta tra 1 e 10", async () => {
    const { serata, film } = await primaSerataEFilm();
    const id = await creaUtente(emailUnica("voto"));
    for (const voto of [0, 11]) {
      await expect(
        admin("insert into public.valutazioni (utente_id, serata_id, film_id, voto) values ($1,$2,$3,$4)", [id, serata, film, voto]),
      ).rejects.toThrow(/check/);
    }
  });

  test("le descrizioni dei film sono di al più 50 parole; quelle dei film in programma, tra 35 e 50", async () => {
    const parole = (s: string) => s.trim().split(/\s+/).length;
    const tutti = await admin<{ titolo: string; motivazione: string }>(
      "select titolo, motivazione from public.film where motivazione is not null",
    );
    expect(tutti.filter((f) => parole(f.motivazione) > 50).map((f) => f.titolo)).toEqual([]);
    const inProgramma = await admin<{ titolo: string; motivazione: string }>(
      `select titolo, motivazione from public.film
       where stato = 'approvato'
         and (ordine_iniziale between 1 and 15 or id in (select film_assegnato_id from public.serate where film_assegnato_id is not null))`,
    );
    expect(inProgramma.length).toBeGreaterThanOrEqual(17);
    expect(inProgramma.filter((f) => parole(f.motivazione) < 35 || parole(f.motivazione) > 50).map((f) => f.titolo)).toEqual([]);
  });

  test("dati iniziali: 24 serate di mercoledì (22 votabili: il 3 marzo è la serata ospite, il 12 maggio è già deciso) e 10 film in gara", async () => {
    const serate = await admin<{ data: string; votabile: boolean }>(
      "select to_char(data,'YYYY-MM-DD') as data, votabile from public.serate where data < '2028-01-01' order by data",
    );
    expect(serate).toHaveLength(24);
    expect(serate.filter((s) => s.votabile)).toHaveLength(22);
    expect(serate[0].data).toBe("2027-01-20");
    expect(serate[23].data).toBe("2027-06-30");
    const film = await admin<{ categoria: string }>("select categoria from public.film where ordine_iniziale between 1 and 10");
    expect(film).toHaveLength(10);
    expect(film.filter((f) => f.categoria === "bambini").length).toBeGreaterThanOrEqual(2);
  });
});
