"use client";

import { LINGUE, type Lingua } from "@/config/cineforum";
import { bottonePrimario } from "@/components/controlli";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import fr from "@/messages/fr.json";
import it from "@/messages/it.json";
import { inclusiveSans } from "./font";
import "./globals.css";

const TESTI: Record<Lingua, typeof it.guasti> = { it: it.guasti, fr: fr.guasti, en: en.guasti, es: es.guasti };

/**
 * L'ultima rete: si è rotta anche la cornice (app/layout.tsx), quindi non si
 * sa in che lingua leggere. Si dice la stessa cosa in tutte e quattro.
 */
export default function ErroreGenerale({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="it" className={inclusiveSans.variable}>
      <body className="flex min-h-dvh flex-col">
        <main className="mx-auto flex w-full max-w-contenuto flex-1 flex-col items-start gap-6 px-4 py-10">
          {LINGUE.map((l) => (
            <section key={l} lang={l} className="flex flex-col gap-2">
              <h1 className="text-titolo-sezione font-grassetto">{TESTI[l].erroreTitolo}</h1>
              <p>{TESTI[l].erroreTesto}</p>
            </section>
          ))}
          <button type="button" onClick={() => retry()} className={bottonePrimario}>{it.guasti.riprova}</button>
        </main>
      </body>
    </html>
  );
}
