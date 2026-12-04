import { urlMappa } from "@/lib/mappa";
import type { Messaggi } from "@/lib/i18n";

/** «Dove: Teatro comunale di Ronco Canavese · Apri su Google Maps». */
export function LuogoConMappa({ luogo, t }: { luogo: string; t: Messaggi }) {
  return (
    <p>
      <span className="font-grassetto">{t.calendario.dove}:</span> {luogo} ·{" "}
      <a href={urlMappa(luogo)} target="_blank" rel="noopener noreferrer">{t.calendario.apriMappa}</a>
    </p>
  );
}
