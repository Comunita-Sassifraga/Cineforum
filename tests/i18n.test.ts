import { describe, expect, test } from "vitest";
import { LINGUA_BASE, LINGUE } from "@/config/cineforum";
import { richiediLink } from "@/lib/auth/accesso";
import type { Client } from "@/lib/db/client";
import { messaggi, riempi, sceglieLingua } from "@/lib/i18n";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import fr from "@/messages/fr.json";
import it from "@/messages/it.json";

const testi = { it, fr, en, es } as const;

/** Tutte le foglie di un oggetto di testi, con il percorso a punti. */
function foglie(oggetto: unknown, prefisso = ""): Record<string, string> {
  const risultato: Record<string, string> = {};
  for (const [chiave, valore] of Object.entries(oggetto as Record<string, unknown>)) {
    const percorso = prefisso ? `${prefisso}.${chiave}` : chiave;
    if (typeof valore === "string") risultato[percorso] = valore;
    else Object.assign(risultato, foglie(valore, percorso));
  }
  return risultato;
}

const segnaposto = (testo: string) => [...testo.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("lingue disponibili", () => {
  test("sono italiano, francese, inglese e spagnolo, e la lingua di partenza è l'italiano", () => {
    expect([...LINGUE]).toEqual(["it", "fr", "en", "es"]);
    expect(LINGUA_BASE).toBe("it");
  });
});

describe("testi", () => {
  const base = foglie(it);

  for (const lingua of ["fr", "en", "es"] as const) {
    test(`ogni chiave di it.json esiste in ${lingua}.json e viceversa`, () => {
      const altra = foglie(testi[lingua]);
      const mancanti = Object.keys(base).filter((k) => !(k in altra));
      const inPiu = Object.keys(altra).filter((k) => !(k in base));
      expect({ mancanti, inPiu }).toEqual({ mancanti: [], inPiu: [] });
    });

    test(`${lingua}: i segnaposto {nome} sono gli stessi dell'italiano`, () => {
      const altra = foglie(testi[lingua]);
      for (const [chiave, testo] of Object.entries(base)) {
        expect(segnaposto(altra[chiave] ?? ""), chiave).toEqual(segnaposto(testo));
      }
    });
  }

  test("nessun testo è vuoto in nessuna lingua", () => {
    for (const lingua of LINGUE) {
      for (const [chiave, testo] of Object.entries(foglie(testi[lingua]))) {
        expect(testo.trim().length, `${lingua}:${chiave}`).toBeGreaterThan(0);
      }
    }
  });

  test("messaggi(lingua) restituisce i testi di quella lingua", () => {
    expect(messaggi("fr").app.nome).toBe(fr.app.nome);
    expect(messaggi("es").accesso.pulsante).toBe(es.accesso.pulsante);
    expect(messaggi("it").accesso.pulsante).not.toBe(messaggi("en").accesso.pulsante);
  });
});

describe("scelta della lingua", () => {
  test("segue la lingua preferita del browser", () => {
    expect(sceglieLingua("fr-CA,fr;q=0.9,en;q=0.8", undefined)).toBe("fr");
  });

  test("rispetta l'ordine di preferenza (q) anche quando non è quello dell'elenco", () => {
    expect(sceglieLingua("de,en;q=0.4,es;q=0.7", undefined)).toBe("es");
  });

  test("una lingua non supportata ripiega sull'italiano", () => {
    expect(sceglieLingua("de-DE,de;q=0.9", undefined)).toBe("it");
  });

  test("senza intestazione è italiano", () => {
    expect(sceglieLingua(null, undefined)).toBe("it");
  });

  test("il cookie vince sull'intestazione", () => {
    expect(sceglieLingua("fr", "es")).toBe("es");
  });

  test("un cookie con valore non valido si ignora", () => {
    expect(sceglieLingua("fr", "xx")).toBe("fr");
    expect(sceglieLingua(null, "<script>")).toBe("it");
  });

  test("una intestazione malformata non fa danni", () => {
    expect(sceglieLingua(";;;,,q=", undefined)).toBe("it");
    expect(sceglieLingua("*", undefined)).toBe("it");
  });
});

describe("lingua nelle email di accesso", () => {
  test("richiediLink passa la lingua al provider come dato dell'utente", async () => {
    const chiamate: unknown[] = [];
    const finto = {
      rpc: async () => ({ data: true, error: null }),
      auth: {
        signInWithOtp: async (argomenti: unknown) => {
          chiamate.push(argomenti);
          return { error: null };
        },
      },
    } as unknown as Client;

    const esito = await richiediLink(finto, {
      email: "Persona@Example.test",
      rete: "1.2.3.4",
      chiaveImpronte: "k",
      lingua: "fr",
    });

    expect(esito).toBe("INVIATO");
    expect(chiamate).toEqual([
      { email: "persona@example.test", options: { shouldCreateUser: true, data: { lingua: "fr" } } },
    ]);
  });
});

describe("segnaposto", () => {
  test("riempi sostituisce ogni {nome} e lascia intatto ciò che non conosce", () => {
    expect(riempi("Tra {n} giorni, {n}!", { n: 3 })).toBe("Tra 3 giorni, 3!");
    expect(riempi("Ciao {nome}", {})).toBe("Ciao {nome}");
  });

  test("i testi dei film con segnaposto si riempiono in ogni lingua", () => {
    for (const lingua of LINGUE) {
      const t = messaggi(lingua);
      expect(riempi(t.serata.meta, { paese: "Iran", anno: 2007 })).toBe("Iran, 2007");
      expect(riempi(t.calendario.chiudeTra, { giorni: 5 })).toContain("5");
    }
  });
});
