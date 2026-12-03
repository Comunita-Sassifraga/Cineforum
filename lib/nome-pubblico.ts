/**
 * Il nome pubblico è facoltativo e compare accanto a una proposta solo se chi
 * l'ha fatta lo vuole. Rispecchia il vincolo della colonna (al massimo 40
 * caratteri); non ammette indirizzi, link né caratteri di controllo, perché
 * finisce in una pagina che chiunque può leggere.
 */

export const NOME_PUBBLICO_MAX = 40;

export type EsitoNome = { ok: true; nome: string | null } | { ok: false };

export function validaNomePubblico(valore: string | null | undefined): EsitoNome {
  const nome = (valore ?? "").trim();
  if (nome === "") return { ok: true, nome: null };
  if (/[\u0000-\u001F\u007F-\u009F]/.test(nome)) return { ok: false };
  if (/@|:\/\/|www\./i.test(nome)) return { ok: false };
  const pulito = nome.replace(/ {2,}/g, " ");
  if ([...pulito].length > NOME_PUBBLICO_MAX) return { ok: false };
  return { ok: true, nome: pulito };
}
