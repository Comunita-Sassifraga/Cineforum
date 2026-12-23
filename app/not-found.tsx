import Link from "next/link";
import { linguaCorrente } from "@/lib/lingua-corrente";
import { messaggi } from "@/lib/i18n";

/** Risponde agli indirizzi sbagliati e a ciò che non esiste (o che chi guarda non può vedere). */
export default async function NonTrovata() {
  const t = messaggi(await linguaCorrente());
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-titolo-pagina font-grassetto">{t.guasti.nonTrovataTitolo}</h1>
      <p>{t.guasti.nonTrovataTesto}</p>
      <p><Link href="/">{t.guasti.calendario}</Link></p>
    </div>
  );
}
