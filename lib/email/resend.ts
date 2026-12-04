/**
 * Invio di un'email tramite l'API HTTP di Resend (la stessa chiave dell'SMTP
 * degli accessi). Server only. L'errore dice solo lo stato della risposta:
 * mai la chiave, mai l'indirizzo di chi doveva riceverla.
 */

import { EMAIL_MITTENTE } from "@/config/limits";

export type Messaggio = { a: string; oggetto: string; testo: string };

export async function inviaEmail(m: Messaggio): Promise<void> {
  const chiave = process.env.RESEND_API_KEY;
  if (!chiave) throw new Error("Variabili d'ambiente mancanti: RESEND_API_KEY (vedi .env.local.example)");
  const risposta = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${chiave}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: `Sassifraga Film Club <${EMAIL_MITTENTE}>`,
      to: [m.a],
      subject: m.oggetto,
      text: m.testo,
    }),
  });
  if (!risposta.ok) throw new Error(`Resend ha rifiutato l'email (stato ${risposta.status})`);
}
