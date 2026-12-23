/**
 * Le intestazioni di sicurezza esistono e next.config.ts le mette su ogni
 * pagina. Un test, non una prova sul sito: controlla che la configurazione le
 * dichiari per il percorso che le prende tutte (`/:percorso*`), così non se ne
 * perde una a una modifica futura.
 */
import { describe, expect, test } from "vitest";
import nextConfig from "@/next.config";
import { INTESTAZIONI_SICUREZZA } from "@/config/intestazioni";

describe("intestazioni di sicurezza", () => {
  test("ci sono quelle che contano, con i valori giusti", () => {
    const per = Object.fromEntries(INTESTAZIONI_SICUREZZA.map((i) => [i.key, i.value]));
    expect(per["X-Frame-Options"]).toBe("DENY");
    expect(per["X-Content-Type-Options"]).toBe("nosniff");
    expect(per["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    expect(per["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(per["Permissions-Policy"]).toContain("geolocation=()");
  });

  test("next.config.ts non svela la tecnologia (niente X-Powered-By)", () => {
    expect(nextConfig.poweredByHeader).toBe(false);
  });

  test("ogni pagina riceve tutte le intestazioni di sicurezza", async () => {
    const regole = await nextConfig.headers!();
    const tutte = regole.find((r) => r.source === "/:percorso*");
    expect(tutte, "manca la regola che copre ogni percorso").toBeTruthy();
    for (const attesa of INTESTAZIONI_SICUREZZA) {
      expect(tutte!.headers).toContainEqual(attesa);
    }
  });

  test("il service worker resta senza copia (regola invariata)", async () => {
    const regole = await nextConfig.headers!();
    const sw = regole.find((r) => r.source === "/sw.js");
    expect(sw?.headers[0].value).toContain("no-cache");
  });
});
