/** Base64 senza Buffer, così funziona identico nel Worker e in Node. */

const BLOCCO = 0x8000;

export function inBase64(dati: Uint8Array): string {
  let testo = "";
  for (let i = 0; i < dati.length; i += BLOCCO) {
    testo += String.fromCharCode(...dati.subarray(i, i + BLOCCO));
  }
  return btoa(testo);
}

export function daBase64(testo: string): Uint8Array {
  const binario = atob(testo);
  const dati = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) dati[i] = binario.charCodeAt(i);
  return dati;
}
