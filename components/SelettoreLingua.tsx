import { LINGUE, NOMI_LINGUE, type Lingua } from "@/config/cineforum";
import { impostaLingua } from "@/app/lingua/actions";
import { messaggi } from "@/lib/i18n";

/** Quattro pulsanti, uno per lingua, ognuno scritto nella propria lingua. */
export function SelettoreLingua({ lingua }: { lingua: Lingua }) {
  const t = messaggi(lingua);
  return (
    <form action={impostaLingua} aria-label={t.lingua.cambia} className="flex flex-wrap gap-2">
      {LINGUE.map((l) => (
        <button
          key={l}
          type="submit"
          name="lingua"
          value={l}
          lang={l}
          aria-current={l === lingua ? "true" : undefined}
          className={`min-h-tocco min-w-tocco rounded-controllo px-3 py-2 ${
            l === lingua ? "bg-verde font-grassetto text-testo" : "border border-linea bg-superficie text-testo"
          }`}
        >
          {NOMI_LINGUE[l]}
        </button>
      ))}
    </form>
  );
}
