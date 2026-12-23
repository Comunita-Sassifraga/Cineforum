import { inScript } from "@/lib/dati-strutturati";

/** JSON-LD nella pagina. Senza dati non scrive nulla. */
export function DatiStrutturati({ dati }: { dati: unknown }) {
  if (!dati) return null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: inScript(dati) }} />;
}
