import type { FilmPubblico } from "@/lib/db/calendario";
import { riempi, type Messaggi } from "@/lib/i18n";

/**
 * La locandina del film, servita dal nostro dominio (mai da TMDB). Senza
 * locandina non disegna nulla: la pagina non ha buchi.
 */
export function Locandina({ film, t, className = "w-20" }: { film: FilmPubblico | null; t: Messaggi; className?: string }) {
  if (!film?.haLocandina) return null;
  return (
    // Immagine già dimensionata (w342) e servita dalla nostra route: l'ottimizzatore di next/image non serve.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/locandina/${film.id}`}
      alt={riempi(t.serata.locandinaAlt, { titolo: film.titolo })}
      loading="lazy"
      className={`h-auto shrink-0 rounded-controllo ${className}`}
    />
  );
}
