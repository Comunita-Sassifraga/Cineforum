import type { MetadataRoute } from "next";
import { URL_APP } from "@/config/limits";

/**
 * Motori di ricerca e assistenti possono leggere calendario, serate e
 * classifica. Fuori ciò che è personale o di servizio: non è una protezione
 * (quella la fanno sessione e database), solo pagine che non serve trovare.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/amministrazione", "/impostazioni", "/api/", "/auth/", "/senza-collegamento"],
    },
    sitemap: `${URL_APP}/sitemap.xml`,
  };
}
