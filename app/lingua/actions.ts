"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { COOKIE_LINGUA } from "@/config/cineforum";
import { eLingua } from "@/lib/i18n";

/** Ricorda la lingua scelta per un anno. Un valore non valido si ignora. */
export async function impostaLingua(formData: FormData): Promise<void> {
  const scelta = formData.get("lingua");
  if (typeof scelta !== "string" || !eLingua(scelta)) return;
  (await cookies()).set(COOKIE_LINGUA, scelta, {
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    maxAge: 365 * 24 * 60 * 60,
  });
  revalidatePath("/", "layout");
}
