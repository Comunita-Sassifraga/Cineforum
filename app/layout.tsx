import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { colori } from "@/config/tokens";
import { inclusiveSans } from "./font";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cineforum Ronco Canavese",
};

export const viewport: Viewport = { themeColor: colori.sfondo };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="it" className={inclusiveSans.variable}>
      <body className="flex min-h-dvh flex-col">
        <main className="mx-auto w-full max-w-contenuto flex-1 px-4 py-10">{children}</main>
      </body>
    </html>
  );
}
