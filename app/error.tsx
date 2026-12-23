"use client";

import { bottonePrimario } from "@/components/controlli";
import { useTestiGuasti } from "@/components/TestiGuasti";

/**
 * Una pagina si è rotta: intestazione e piè di pagina restano. Il codice è lo
 * stesso `digest` che sta nel registro di Cloudflare: con quello si ritrova l'errore.
 */
export default function PaginaErrore({ error, retry }: { error: unknown; retry: () => void }) {
  const g = useTestiGuasti();
  if (!g) return null;
  const codice = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : null;
  return (
    <div role="alert" className="flex flex-col items-start gap-6">
      <h1 className="text-titolo-pagina font-grassetto">{g.erroreTitolo}</h1>
      <p>{g.erroreTesto}</p>
      <button type="button" onClick={() => retry()} className={bottonePrimario}>{g.riprova}</button>
      {/* Un indirizzo intero e non <Link>: se il programma nel browser è rotto, questo funziona lo stesso. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <p><a href="/">{g.calendario}</a></p>
      {codice ? <p className="text-nota text-testo-secondario">{g.codice.replace("{codice}", codice)}</p> : null}
    </div>
  );
}
