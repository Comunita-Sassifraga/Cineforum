"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Messaggi } from "@/lib/i18n";

/**
 * I testi della pagina d'errore, già nella lingua di chi legge. `error.tsx`
 * gira nel browser e non può chiederli al server: li riceve da qui, così nel
 * programma del browser non finiscono i testi di tutte e quattro le lingue.
 */
const Testi = createContext<Messaggi["guasti"] | null>(null);

export function TestiGuasti({ testi, children }: { testi: Messaggi["guasti"]; children: ReactNode }) {
  return <Testi.Provider value={testi}>{children}</Testi.Provider>;
}

export const useTestiGuasti = () => useContext(Testi);
