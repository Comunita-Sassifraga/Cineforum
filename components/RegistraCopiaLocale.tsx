"use client";

import { useEffect } from "react";

/**
 * Consegna public/sw.js al browser. Solo in una build vera: durante lo
 * sviluppo una copia delle pagine mostrerebbe il lavoro di ieri. E solo dove
 * il browser lo permette (https o localhost).
 */
export function RegistraCopiaLocale() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    // Se fallisce non c'è niente da fare e niente da scrivere in un log:
    // senza la copia l'app chiede la connessione, come sempre.
    void navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
