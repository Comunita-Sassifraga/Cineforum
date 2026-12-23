import type { MetadataRoute } from "next";
import { URL_APP } from "@/config/limits";
import { leggiVistaCalendario } from "@/lib/db/calendario";

export const dynamic = "force-dynamic";

/** Le pagine che si vedono senza account: calendario, classifica e ogni serata. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { serate } = await leggiVistaCalendario();
  return ["/", "/classifica", ...serate.map((s) => `/serata/${s.id}`)].map((p) => ({ url: `${URL_APP}${p}` }));
}
