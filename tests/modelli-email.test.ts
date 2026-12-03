import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { VALIDITA_LINK_MINUTI } from "@/config/limits";

const leggi = (rel: string) => readFileSync(join(import.meta.dirname, "..", rel), "utf8");

const MODELLI = [
  { file: "supabase/templates/magic_link.html", tipo: "magiclink" },
  { file: "supabase/templates/confirmation.html", tipo: "signup" },
] as const;

describe("modelli delle email di accesso", () => {
  for (const { file, tipo } of MODELLI) {
    describe(file, () => {
      const testo = leggi(file);

      test("ha un ramo per francese, inglese e spagnolo e uno di ripiego in italiano", () => {
        expect(testo).toContain('eq $lingua "fr"');
        expect(testo).toContain('eq $lingua "en"');
        expect(testo).toContain('eq $lingua "es"');
        expect(testo).toContain("{{ else }}");
      });

      test("la lingua si legge senza lanciare un errore quando manca", () => {
        expect(testo).toContain('{{ $lingua := "it" }}');
        expect(testo).toContain("{{ if .Data }}{{ if .Data.lingua }}{{ $lingua = .Data.lingua }}{{ end }}{{ end }}");
      });

      test(`ogni ramo ha il collegamento di verifica di tipo ${tipo}`, () => {
        const collegamento = `{{ .SiteURL }}/auth/conferma?token_hash={{ .TokenHash }}&amp;type=${tipo}`;
        expect(testo.split(collegamento)).toHaveLength(5); // quattro rami
      });

      test("ogni ramo dice quanto vale il link, quanto VALIDITA_LINK_MINUTI", () => {
        const senzaCommenti = testo.replace(/<!--[\s\S]*?-->/g, "");
        expect(senzaCommenti.match(new RegExp(`\\b${VALIDITA_LINK_MINUTI}\\b`, "g"))).toHaveLength(4);
      });

      test("non cita più Wild Working", () => {
        expect(testo).not.toMatch(/Wild Working|coworking/i);
      });
    });
  }

  test("config.toml: otp_expiry coincide con VALIDITA_LINK_MINUTI e i modelli sono quelli giusti", () => {
    const config = leggi("supabase/config.toml");
    expect(config).toContain(`otp_expiry = ${VALIDITA_LINK_MINUTI * 60}`);
    expect(config).toContain('content_path = "./supabase/templates/magic_link.html"');
    expect(config).toContain('content_path = "./supabase/templates/confirmation.html"');
  });
});
