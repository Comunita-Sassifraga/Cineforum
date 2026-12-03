/**
 * Lingue dell'interfaccia: scelta della lingua e accesso ai testi.
 * I testi stanno in `messages/<lingua>.json`; `it.json` è la forma di
 * riferimento e `tests/i18n.test.ts` verifica che le altre la rispettino.
 */

import { LINGUA_BASE, LINGUE, type Lingua } from "@/config/cineforum";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import fr from "@/messages/fr.json";
import it from "@/messages/it.json";

export type { Lingua };
export type Messaggi = typeof it;

const TESTI: Record<Lingua, Messaggi> = { it, fr, en, es };

export function eLingua(valore: string | undefined | null): valore is Lingua {
  return (LINGUE as readonly string[]).includes(valore ?? "");
}

export function messaggi(lingua: Lingua): Messaggi {
  return TESTI[lingua];
}

/**
 * Sceglie la lingua: prima il cookie (se valido), poi la preferenza del
 * browser (`Accept-Language`, per peso decrescente), altrimenti l'italiano.
 * Mai un errore: un valore illeggibile si ignora.
 */
export function sceglieLingua(acceptLanguage: string | null, cookie: string | undefined): Lingua {
  if (eLingua(cookie)) return cookie;
  if (!acceptLanguage) return LINGUA_BASE;

  const candidati = acceptLanguage
    .split(",")
    .map((parte, indice) => {
      const [tag = "", ...parametri] = parte.trim().split(";");
      const q = parametri.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const peso = q ? Number(q.slice(2)) : 1;
      return {
        lingua: tag.trim().toLowerCase().split("-")[0] ?? "",
        peso: Number.isFinite(peso) ? peso : 0,
        indice,
      };
    })
    .filter((c) => eLingua(c.lingua) && c.peso > 0)
    .sort((a, b) => b.peso - a.peso || a.indice - b.indice);

  const prima = candidati[0]?.lingua;
  return eLingua(prima) ? prima : LINGUA_BASE;
}

/** Mette i valori al posto dei segnaposto: riempi("Tra {n} giorni", { n: 3 }). */
export function riempi(testo: string, valori: Record<string, string | number>): string {
  return testo.replace(/\{(\w+)\}/g, (intero, nome: string) =>
    nome in valori ? String(valori[nome]) : intero,
  );
}
