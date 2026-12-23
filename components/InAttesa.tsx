"use client";

import { useLinkStatus } from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useFormStatus } from "react-dom";

/**
 * Segnali di attesa per le linee lente. Non si usa loading.tsx: con quello la
 * pagina parte prima di sapere com'è andata, e un «pagina non trovata» o un
 * rinvio all'accesso risponderebbero 200 invece di 404 o 307.
 */

const SBIADITO = "opacity-50";

/** Dentro un <Link>: il testo si sbiadisce finché la pagina nuova non arriva. */
export function TestoCollegamento({ children, className = "" }: { children: ReactNode; className?: string }) {
  const { pending } = useLinkStatus();
  return <span aria-busy={pending || undefined} className={`${className} ${pending ? SBIADITO : ""}`}>{children}</span>;
}

/** Invio di un modulo: mentre parte non si può premere di nuovo. */
export function BottoneInvio({ className = "", ...resto }: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type" | "disabled">) {
  const { pending } = useFormStatus();
  return <button {...resto} type="submit" disabled={pending} aria-busy={pending || undefined} className={`${className} ${pending ? SBIADITO : ""}`} />;
}
