import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { colori } from "@/config/tokens";
import { linguaCorrente } from "@/lib/lingua-corrente";
import { messaggi } from "@/lib/i18n";
import { Intestazione } from "@/components/Intestazione";
import { SelettoreLingua } from "@/components/SelettoreLingua";
import { URL_INFORMATIVA_PRIVACY } from "@/config/limits";
import { utenteAttuale } from "@/lib/auth/sessione";
import { inclusiveSans } from "./font";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messaggi(await linguaCorrente()).app.nome };
}

export const viewport: Viewport = { themeColor: colori.sfondo };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const lingua = await linguaCorrente();
  const t = messaggi(lingua);
  const connesso = (await utenteAttuale()) !== null;
  return (
    <html lang={lingua} className={inclusiveSans.variable}>
      <body className="flex min-h-dvh flex-col">
        <Intestazione t={t} connesso={connesso} />
        <main className="mx-auto w-full max-w-contenuto flex-1 px-4 py-10">{children}</main>
        <footer className="mx-auto flex w-full max-w-contenuto flex-col gap-4 px-4 pb-8">
          <SelettoreLingua lingua={lingua} />
          <p className="text-nota text-testo-secondario">
            {t.pieDiPagina.organizzatori} · <a href={URL_INFORMATIVA_PRIVACY}>{t.pieDiPagina.privacy}</a>
          </p>
        </footer>
      </body>
    </html>
  );
}
