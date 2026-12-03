import type { MetadataRoute } from "next";
import { colori } from "@/config/tokens";
import { messaggi } from "@/lib/i18n";

/**
 * Ciò che il telefono legge per mettere l'app nella schermata Home. Next lo
 * serve su /manifest.webmanifest e lo collega da ogni pagina.
 *
 * Il manifesto è unico per tutti, quindi usa l'italiano, la lingua di partenza
 * (le persone vedono comunque l'app nella propria lingua). Il nome breve è
 * quello che sta sotto l'icona: circa dodici caratteri.
 *
 * I colori vengono da config/tokens.ts (regola 12). `display: standalone`
 * apre l'app senza barra degli indirizzi; `start_url` è il calendario.
 */

export default function manifest(): MetadataRoute.Manifest {
  const m = messaggi("it");
  return {
    name: m.app.nome,
    short_name: m.app.nomeBreve,
    description: m.app.descrizione,
    lang: "it",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: colori.sfondo,
    theme_color: colori.sfondo,
    icons: [
      { src: "/icona-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icona-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // Android ritaglia l'icona (cerchio, quadrato arrotondato…) e garantisce
      // solo il centro: questa ha il margine largo che sopravvive al ritaglio.
      { src: "/icona-mascherabile-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
