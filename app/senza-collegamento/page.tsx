import Link from "next/link";
import { contestoPagina } from "@/lib/pagina";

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
