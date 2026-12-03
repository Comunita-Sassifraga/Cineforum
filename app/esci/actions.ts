"use server";

import { redirect } from "next/navigation";
import { esci } from "@/lib/auth/accesso";
import { clientServer } from "@/lib/db/server";

export async function esciAction(): Promise<void> {
  await esci(await clientServer());
  redirect("/");
}
