import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { colori } from "@/config/tokens";
import { linguaCorrente } from "@/lib/lingua-corrente";
import { messaggi } from "@/lib/i18n";
import { SelettoreLingua } from "@/components/SelettoreLingua";
import { inclusiveSans } from "./font";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  return { title: messaggi(await linguaCorrente()).app.nome };
}

export const viewport: Viewport = { themeColor: colori.sfondo };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const lingua = await linguaCorrente();
  return (
    <html lang={lingua} className={inclusiveSans.variable}>
      <body className="flex min-h-dvh flex-col">
        <main className="mx-auto w-full max-w-contenuto flex-1 px-4 py-10">{children}</main>
        <footer className="mx-auto w-full max-w-contenuto px-4 pb-8">
          <SelettoreLingua lingua={lingua} />
        </footer>
      </body>
    </html>
  );
}
