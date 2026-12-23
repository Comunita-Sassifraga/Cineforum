import type { Metadata } from "next";
import { metadatiPagina } from "@/lib/anteprima";
import { messaggi } from "@/lib/i18n";
import { linguaCorrente } from "@/lib/lingua-corrente";
import Link from "next/link";
import { contestoPagina } from "@/lib/pagina";

export async function generateMetadata(): Promise<Metadata> {
  const lingua = await linguaCorrente();
  const t = messaggi(lingua);
  return metadatiPagina(lingua, t.senzaCollegamento.titolo, { privata: true });
}

/** Risponde, senza connessione, a ogni indirizzo che non è il calendario. */
export default async function SenzaCollegamento() {
  const { t } = await contestoPagina();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-titolo-pagina font-grassetto">{t.senzaCollegamento.titolo}</h1>
      <p>{t.senzaCollegamento.testo}</p>
      <p><Link href="/">{t.senzaCollegamento.riprova}</Link></p>
    </div>
  );
}
