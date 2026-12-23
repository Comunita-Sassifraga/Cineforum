import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { colori } from "@/config/tokens";
import { linguaCorrente } from "@/lib/lingua-corrente";
import { messaggi } from "@/lib/i18n";
import { metadatiCondivisione } from "@/lib/anteprima";
import { RegistraCopiaLocale } from "@/components/RegistraCopiaLocale";
import { Intestazione } from "@/components/Intestazione";
import { TestiGuasti } from "@/components/TestiGuasti";
import { SelettoreLingua } from "@/components/SelettoreLingua";
import { URL_INFORMATIVA_PRIVACY } from "@/config/limits";
import { utenteAttuale } from "@/lib/auth/sessione";
import { inclusiveSans } from "./font";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const lingua = await linguaCorrente();
  const t = messaggi(lingua);
  return {
    ...metadatiCondivisione({ lingua, titolo: t.app.nome, descrizione: t.app.descrizione }),
    // L'iPhone ignora le icone del manifesto e prende solo questa.
    icons: { icon: "/icona-192.png", apple: "/icona-apple-180.png" },
    appleWebApp: { capable: true, title: t.app.nomeBreve, statusBarStyle: "default" },
  };
}

export const viewport: Viewport = { themeColor: colori.sfondo };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const lingua = await linguaCorrente();
  const t = messaggi(lingua);
  const connesso = (await utenteAttuale()) !== null;
  return (
    <html lang={lingua} className={inclusiveSans.variable}>
      <body className="flex min-h-dvh flex-col">
        <a href="#contenuto" className="sr-only focus:not-sr-only focus:p-4">{t.intestazione.saltaAlContenuto}</a>
        <RegistraCopiaLocale />
        <Intestazione t={t} connesso={connesso} />
        <main id="contenuto" tabIndex={-1} className="mx-auto w-full max-w-contenuto flex-1 px-4 py-10">
          <TestiGuasti testi={t.guasti}>{children}</TestiGuasti>
        </main>
        <footer className="mx-auto flex w-full max-w-contenuto flex-col gap-4 px-4 pb-8">
          <SelettoreLingua lingua={lingua} />
          <p className="text-nota text-testo-secondario">
            {t.pieDiPagina.organizzatori} · <a href={URL_INFORMATIVA_PRIVACY}>{t.pieDiPagina.privacy}</a>
          </p>
          <p className="text-nota text-testo-secondario">
            <a href="https://www.themoviedb.org" rel="noopener noreferrer">{t.pieDiPagina.tmdb}</a>
          </p>
        </footer>
      </body>
    </html>
  );
}
