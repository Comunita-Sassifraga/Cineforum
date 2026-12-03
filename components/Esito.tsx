import type { Messaggi } from "@/lib/i18n";

const BUONI = new Set(["votoOk", "votoTolto", "codiceOk", "valutazioneOk", "propostaOk", "inviato", "fatto"]);

/** Una riga con l'esito dell'ultima azione. Un codice sconosciuto non mostra nulla. */
export function Esito({ codice, t }: { codice: string | undefined; t: Messaggi }) {
  if (!codice) return null;
  const testo = (t.esiti as Record<string, string>)[codice] ?? (codice === "inviato" ? t.accesso.inviato : undefined);
  if (!testo) return null;
  return (
    <p
      role={BUONI.has(codice) ? "status" : "alert"}
      className={`border border-linea bg-superficie p-4 font-grassetto ${BUONI.has(codice) ? "text-verde-testo" : "text-errore"}`}
    >
      {testo}
    </p>
  );
}
