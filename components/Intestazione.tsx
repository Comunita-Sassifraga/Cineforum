import Link from "next/link";
import { esciAction } from "@/app/esci/actions";
import { bottoneSecondario } from "@/components/controlli";
import { URL_SITO } from "@/config/limits";
import type { Messaggi } from "@/lib/i18n";

/** Barra in alto: logo (porta al sito dell'associazione), calendario, classifica, proponi, e accedi/esci. */
export function Intestazione({ t, connesso }: { t: Messaggi; connesso: boolean }) {
  return (
    <header className="border-b border-linea">
      <div className="mx-auto flex w-full max-w-contenuto flex-col gap-2 px-4 py-4">
        <div className="flex items-center gap-3">
          <a href={URL_SITO} className="inline-flex min-h-tocco min-w-tocco items-center justify-center">
            {/* Immagine già ridotta all'altezza giusta (public/): l'ottimizzatore di next/image non serve. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-sassifraga.png" alt={t.intestazione.logoSito} className="h-logo w-auto" />
          </a>
          <Link href="/" className="text-titolo-sezione font-grassetto text-testo no-underline">
            {t.app.nome}
          </Link>
        </div>
        <nav aria-label={t.app.nome} className="flex flex-wrap items-center gap-4">
          <Link href="/">{t.intestazione.calendario}</Link>
          <Link href="/classifica">{t.intestazione.classifica}</Link>
          <Link href="/proponi">{t.intestazione.proponi}</Link>
          {connesso ? (
            <>
              <Link href="/impostazioni">{t.intestazione.impostazioni}</Link>
              <form action={esciAction}>
                <button type="submit" className={bottoneSecondario}>
                  {t.intestazione.esci}
                </button>
              </form>
            </>
          ) : (
            <Link href="/accedi">{t.intestazione.accedi}</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
