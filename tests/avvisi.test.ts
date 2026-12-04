import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { LINGUE, SEDE_NOME } from "@/config/cineforum";
import { EMAIL_MITTENTE, GIORNI_AVVISO_SERATA, ORA_INVIO_AVVISO, URL_APP } from "@/config/limits";
import { avvisoDaInviare, promemoriaVotoDaInviare } from "@/lib/calendario";
import { inviaAvvisi, type Destinatario, type Dipendenze, type FilmAvviso, type SerataAvviso } from "@/lib/avvisi";
import { testoAvvisoSerata, testoPromemoriaVoto } from "@/lib/email/avviso-serata";
import { inviaEmail } from "@/lib/email/resend";

const FILM = {
  titolo: "Il vento fa il suo giro", anno: 2005, paese: "Italia", categoria: "montagna" as const,
  motivazione: "Un pastore francese arriva in una valle occitana e il paese lo mette alla prova.", regista: "Giorgio Diritti",
};
const SERATA: SerataAvviso & { film: FilmAvviso } = {
  id: "6bf6c819-84c3-42d9-9e6b-f86be55660a8", data: "2027-01-20", oraInizio: "21:00", luogo: SEDE_NOME, aCuraDi: null, votabile: true, film: FILM,
};
const istante = (iso: string) => new Date(iso);

describe("quando parte l'avviso", () => {
  test("è l'ora fissata del giorno in cui chiude il voto: 7 giorni prima, alle 9:00 di Roma", () => {
    expect(GIORNI_AVVISO_SERATA).toBe(7);
    expect(ORA_INVIO_AVVISO).toBe(9);
    // 13 gennaio 2027, ora solare: le 9:00 di Roma sono le 8:00 UTC.
    expect(avvisoDaInviare("2027-01-20", "21:00", istante("2027-01-13T07:59:59Z"))).toBe(false);
    expect(avvisoDaInviare("2027-01-20", "21:00", istante("2027-01-13T08:00:00Z"))).toBe(true);
  });

  test("con l'ora legale le 9:00 di Roma sono le 7:00 UTC", () => {
    // 7 aprile 2027 (serata del 14 aprile): ora legale.
    expect(avvisoDaInviare("2027-04-14", "21:00", istante("2027-04-07T06:59:59Z"))).toBe(false);
    expect(avvisoDaInviare("2027-04-14", "21:00", istante("2027-04-07T07:00:00Z"))).toBe(true);
  });

  test("se il programmatore salta un giorno, l'avviso parte il giorno dopo, ma non a serata iniziata", () => {
    expect(avvisoDaInviare("2027-01-20", "21:00", istante("2027-01-15T10:00:00Z"))).toBe(true);
    expect(avvisoDaInviare("2027-01-20", "21:00", istante("2027-01-20T19:59:59Z"))).toBe(true); // 20:59 a Roma
    expect(avvisoDaInviare("2027-01-20", "21:00", istante("2027-01-20T20:00:00Z"))).toBe(false); // 21:00 a Roma
    expect(avvisoDaInviare("2027-01-20", "21:00", istante("2027-01-25T10:00:00Z"))).toBe(false);
  });

  test("senza ora scritta conta l'ora d'inizio di partenza (21:00)", () => {
    expect(avvisoDaInviare("2027-01-20", null, istante("2027-01-20T19:59:59Z"))).toBe(true);
    expect(avvisoDaInviare("2027-01-20", null, istante("2027-01-20T20:00:00Z"))).toBe(false);
  });
});

describe("testo dell'avviso", () => {
  for (const lingua of LINGUE) {
    test(`${lingua}: dice quando, dove, che film è, e come non riceverlo più`, () => {
      const { oggetto, testo } = testoAvvisoSerata(lingua, SERATA);
      for (const parte of ["Il vento fa il suo giro", "2005", "Italia", "21:00", "Giorgio Diritti", FILM.motivazione,
        `${URL_APP}/serata/${SERATA.id}`, `${URL_APP}/impostazioni`, "https://www.google.com/maps/search/"]) {
        expect(testo, `${lingua}: ${parte}`).toContain(parte);
      }
      expect(oggetto).toContain("Il vento fa il suo giro");
      expect(oggetto).toContain("21:00");
      expect(`${oggetto}\n${testo}`).not.toMatch(/undefined|null|\{\w+\}/);
    });
  }

  test("la data è nella lingua della persona", () => {
    expect(testoAvvisoSerata("it", SERATA).testo).toMatch(/mercoledì 20 gennaio/);
    expect(testoAvvisoSerata("en", SERATA).testo).toMatch(/Wednesday, January 20/);
    expect(testoAvvisoSerata("fr", SERATA).testo).toMatch(/mercredi 20 janvier/);
    expect(testoAvvisoSerata("es", SERATA).testo).toMatch(/miércoles,? 20 de enero/);
  });

  test("la serata ospite dice chi la cura", () => {
    const testo = testoAvvisoSerata("it", { ...SERATA, aCuraDi: "Altra quota APS" }).testo;
    expect(testo).toContain("Altra quota APS");
  });

  test("senza regista, senza paese o senza motivazione le righe mancanti non compaiono", () => {
    const { testo } = testoAvvisoSerata("it", {
      ...SERATA, film: { ...FILM, regista: null, paese: null, motivazione: null, categoria: null },
    });
    expect(testo).not.toMatch(/Regia|undefined|null/);
    expect(testo).toContain("(2005)");
  });

  test("senza ora scritta dice 21:00", () => {
    expect(testoAvvisoSerata("it", { ...SERATA, oraInizio: null }).testo).toContain("21:00");
  });

  test("la mappa porta alle coordinate della sede, o cerca il luogo scritto a mano", () => {
    expect(testoAvvisoSerata("it", SERATA).testo).toContain("45.498981973419504");
    expect(testoAvvisoSerata("it", { ...SERATA, luogo: "Sala della Pro Loco" }).testo).toContain("Sala+della+Pro+Loco");
  });
});

describe("inviaAvvisi", () => {
  const MATTINA = istante("2027-01-13T08:30:00Z");
  const persone: Destinatario[] = [
    { utenteId: "u1", email: "uno@example.test", lingua: "it" },
    { utenteId: "u2", email: "deux@example.test", lingua: "fr" },
  ];
  let inviate: { a: string; oggetto: string; testo: string }[];
  let prenotate: string[];
  let annullate: { serata: string; utenti: string[] }[];
  let serate: SerataAvviso[];
  let daFallire: Set<string>;

  const dipendenze = (): Dipendenze => ({
    serate: async () => serate,
    prenota: async (id) => {
      prenotate.push(id);
      return persone;
    },
    annulla: async (serata, utenti) => {
      annullate.push({ serata, utenti });
    },
    prenotaPromemoria: async () => [],
    annullaPromemoria: async () => undefined,
    invia: async (m) => {
      if (daFallire.has(m.a)) throw new Error("rifiutata");
      inviate.push(m);
    },
  });

  beforeEach(() => {
    inviate = [];
    prenotate = [];
    annullate = [];
    daFallire = new Set();
    serate = [SERATA];
  });

  test("scrive a ognuno nella sua lingua, con il film e le 21:00", async () => {
    const esito = await inviaAvvisi(MATTINA, dipendenze());
    expect(esito).toEqual({ serate: 1, inviati: 2, falliti: 0 });
    expect(inviate.map((m) => m.a)).toEqual(["uno@example.test", "deux@example.test"]);
    expect(inviate[0].testo).toMatch(/mercoledì 20 gennaio/);
    expect(inviate[1].testo).toMatch(/mercredi 20 janvier/);
    for (const m of inviate) expect(m.testo).toContain("21:00");
    expect(annullate).toEqual([]);
  });

  test("prima dell'ora o dopo la serata non scrive e non prenota nessuno", async () => {
    expect(await inviaAvvisi(istante("2027-01-13T07:00:00Z"), dipendenze())).toEqual({ serate: 0, inviati: 0, falliti: 0 });
    expect(await inviaAvvisi(istante("2027-01-21T08:00:00Z"), dipendenze())).toEqual({ serate: 0, inviati: 0, falliti: 0 });
    expect(prenotate).toEqual([]);
    expect(inviate).toEqual([]);
  });

  test("una serata senza film non genera avvisi", async () => {
    serate = [{ ...SERATA, film: null }];
    expect(await inviaAvvisi(MATTINA, dipendenze())).toEqual({ serate: 0, inviati: 0, falliti: 0 });
    expect(prenotate).toEqual([]);
  });

  test("se l'invio a una persona fallisce, le altre lo ricevono e solo lei viene rimessa in coda", async () => {
    daFallire.add("deux@example.test");
    const esito = await inviaAvvisi(MATTINA, dipendenze());
    expect(esito).toEqual({ serate: 1, inviati: 1, falliti: 1 });
    expect(inviate.map((m) => m.a)).toEqual(["uno@example.test"]);
    expect(annullate).toEqual([{ serata: SERATA.id, utenti: ["u2"] }]);
  });

  test("tratta ogni serata della finestra, anche più d'una", async () => {
    serate = [SERATA, { ...SERATA, id: "altra", data: "2027-01-14" }];
    const esito = await inviaAvvisi(istante("2027-01-13T08:30:00Z"), dipendenze());
    expect(esito.serate).toBe(2);
    expect(prenotate).toEqual([SERATA.id, "altra"]);
  });
});

describe("inviaEmail (Resend)", () => {
  let richieste: { url: string; init: RequestInit }[];
  let stato: number;

  beforeEach(() => {
    richieste = [];
    stato = 200;
    vi.stubEnv("RESEND_API_KEY", "re_chiave_di_prova");
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      richieste.push({ url, init });
      return new Response(JSON.stringify({ id: "x" }), { status: stato });
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  test("manda il messaggio a Resend con il mittente del Film Club e testo semplice", async () => {
    await inviaEmail({ a: "uno@example.test", oggetto: "Oggetto", testo: "Corpo" });
    expect(richieste).toHaveLength(1);
    expect(richieste[0].url).toBe("https://api.resend.com/emails");
    expect((richieste[0].init.headers as Record<string, string>).authorization).toBe("Bearer re_chiave_di_prova");
    expect(JSON.parse(richieste[0].init.body as string)).toEqual({
      from: `Sassifraga Film Club <${EMAIL_MITTENTE}>`, to: ["uno@example.test"], subject: "Oggetto", text: "Corpo",
    });
  });

  test("se Resend rifiuta, lancia un errore che non contiene né la chiave né l'indirizzo", async () => {
    stato = 422;
    const errore = await inviaEmail({ a: "uno@example.test", oggetto: "O", testo: "T" }).catch((e: Error) => e);
    expect(errore).toBeInstanceOf(Error);
    expect((errore as Error).message).toContain("422");
    expect((errore as Error).message).not.toContain("re_chiave_di_prova");
    expect((errore as Error).message).not.toContain("uno@example.test");
  });

  test("senza chiave lancia, e non chiama la rete", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    await expect(inviaEmail({ a: "a@example.test", oggetto: "O", testo: "T" })).rejects.toThrow(/RESEND_API_KEY/);
    expect(richieste).toEqual([]);
  });
});

describe("lib/db/diritti: interruttore degli avvisi", () => {
  const finto = (risposta: { data?: unknown; error?: unknown }, chiamate: unknown[]) =>
    ({
      from: () => ({
        update: (v: unknown) => {
          chiamate.push(v);
          return { eq: async () => ({ error: risposta.error ?? null }) };
        },
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: risposta.data ?? null, error: risposta.error ?? null }) }) }),
      }),
    }) as never;

  test("salva solo la colonna avvisi_email", async () => {
    const { impostaAvvisiEmail } = await import("@/lib/db/diritti");
    const chiamate: unknown[] = [];
    expect(await impostaAvvisiEmail(finto({}, chiamate), "u1", false)).toEqual({ ok: true });
    expect(chiamate).toEqual([{ avvisi_email: false }]);
  });

  test("se il database rifiuta, dice ok: false", async () => {
    const { impostaAvvisiEmail } = await import("@/lib/db/diritti");
    expect(await impostaAvvisiEmail(finto({ error: { message: "x" } }, []), "u1", true)).toEqual({ ok: false });
  });

  test("legge l'interruttore, acceso se la riga manca", async () => {
    const { avvisiEmailAttivi } = await import("@/lib/db/diritti");
    expect(await avvisiEmailAttivi(finto({ data: { avvisi_email: false } }, []), "u1")).toBe(false);
    expect(await avvisiEmailAttivi(finto({ data: null }, []), "u1")).toBe(true);
  });
});

describe("quando parte il promemoria di voto", () => {
  test("dalle 9:00 di Roma dell'ultimo giorno di voto fino alla chiusura (mezzanotte)", () => {
    // Serata 20 gennaio 2027: il voto chiude a mezzanotte tra il 12 e il 13 gennaio (Roma).
    expect(promemoriaVotoDaInviare("2027-01-20", istante("2027-01-12T07:59:59Z"))).toBe(false); // 08:59
    expect(promemoriaVotoDaInviare("2027-01-20", istante("2027-01-12T08:00:00Z"))).toBe(true); // 09:00
    expect(promemoriaVotoDaInviare("2027-01-20", istante("2027-01-12T22:59:59Z"))).toBe(true); // 23:59
    expect(promemoriaVotoDaInviare("2027-01-20", istante("2027-01-12T23:00:00Z"))).toBe(false); // 00:00: voto chiuso
  });
});

describe("testo del promemoria di voto", () => {
  for (const lingua of LINGUE) {
    test(`${lingua}: dice che il voto chiude stanotte, il film in testa, il link per votare e come non riceverlo`, () => {
      const { oggetto, testo } = testoPromemoriaVoto(lingua, SERATA);
      for (const parte of ["Il vento fa il suo giro", `${URL_APP}/serata/${SERATA.id}`, `${URL_APP}/impostazioni`]) {
        expect(testo, `${lingua}: ${parte}`).toContain(parte);
      }
      expect(oggetto.length).toBeGreaterThan(5);
      expect(`${oggetto}\n${testo}`).not.toMatch(/undefined|null|\{\w+\}/);
    });
  }

  test("senza film in testa il testo regge", () => {
    const { testo } = testoPromemoriaVoto("it", { ...SERATA, film: null });
    expect(testo).not.toMatch(/undefined|null/);
    expect(testo).toContain(`${URL_APP}/serata/${SERATA.id}`);
  });
});

describe("inviaAvvisi con promemoria di voto", () => {
  const SERA_PRIMA = istante("2027-01-12T09:00:00Z"); // 10:00 a Roma, un giorno prima della chiusura
  let inviate: { a: string; oggetto: string }[];
  let prenotatePromemoria: string[];
  let annullatePromemoria: { serata: string; utenti: string[] }[];
  let serate: SerataAvviso[];
  let daFallire: Set<string>;
  const persone: Destinatario[] = [
    { utenteId: "u1", email: "uno@example.test", lingua: "it" },
    { utenteId: "u2", email: "deux@example.test", lingua: "fr" },
  ];

  const dip = (): Dipendenze => ({
    serate: async () => serate,
    prenota: async () => [],
    annulla: async () => undefined,
    prenotaPromemoria: async (id) => {
      prenotatePromemoria.push(id);
      return persone;
    },
    annullaPromemoria: async (serata, utenti) => {
      annullatePromemoria.push({ serata, utenti });
    },
    invia: async (m) => {
      if (daFallire.has(m.a)) throw new Error("rifiutata");
      inviate.push(m);
    },
  });

  beforeEach(() => {
    inviate = [];
    prenotatePromemoria = [];
    annullatePromemoria = [];
    daFallire = new Set();
    serate = [SERATA];
  });

  test("scrive a chi non ha votato, ognuno nella sua lingua", async () => {
    const esito = await inviaAvvisi(SERA_PRIMA, dip());
    expect(esito).toEqual({ serate: 0, inviati: 2, falliti: 0 });
    expect(inviate.map((m) => m.a)).toEqual(["uno@example.test", "deux@example.test"]);
    expect(prenotatePromemoria).toEqual([SERATA.id]);
  });

  test("non scrive per serate non votabili o ospiti, e non fuori dalla finestra", async () => {
    serate = [{ ...SERATA, votabile: false }];
    expect((await inviaAvvisi(SERA_PRIMA, dip())).inviati).toBe(0);
    serate = [{ ...SERATA, aCuraDi: "Altra quota APS" }];
    expect((await inviaAvvisi(SERA_PRIMA, dip())).inviati).toBe(0);
    serate = [SERATA];
    expect((await inviaAvvisi(istante("2027-01-12T06:00:00Z"), dip())).inviati).toBe(0); // 07:00 a Roma
    expect(prenotatePromemoria).toEqual([]);
  });

  test("se l'invio a una persona fallisce, solo lei viene rimessa in coda", async () => {
    daFallire.add("deux@example.test");
    const esito = await inviaAvvisi(SERA_PRIMA, dip());
    expect(esito).toEqual({ serate: 0, inviati: 1, falliti: 1 });
    expect(annullatePromemoria).toEqual([{ serata: SERATA.id, utenti: ["u2"] }]);
  });
});
