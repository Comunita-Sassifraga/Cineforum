import { describe, expect, test } from "vitest";
import { PASSO_GIORNI, PRIMA_SERATA, ULTIMA_DATA } from "@/config/cineforum";
import {
  chiusuraVoto,
  fineModificaValutazione,
  finestraCodice,
  generaDateSerate,
  votoAperto,
} from "@/lib/calendario";
import { giornoSettimana } from "@/lib/dates";

const DODICI_SERATE = [
  "2027-01-20", "2027-02-03", "2027-02-17", "2027-03-03", "2027-03-17", "2027-03-31",
  "2027-04-14", "2027-04-28", "2027-05-12", "2027-05-26", "2027-06-09", "2027-06-23",
];

describe("date delle serate", () => {
  test("ogni 2 mercoledì dal 20 gennaio al 30 giugno 2027 sono esattamente 12", () => {
    expect(generaDateSerate("2027-01-20", 14, "2027-06-30")).toEqual(DODICI_SERATE);
  });

  test("con i valori di configurazione dà le stesse 12 date", () => {
    expect(generaDateSerate(PRIMA_SERATA, PASSO_GIORNI, ULTIMA_DATA)).toEqual(DODICI_SERATE);
  });

  test("ogni serata cade di mercoledì (3 = ISO mercoledì)", () => {
    for (const data of DODICI_SERATE) expect(giornoSettimana(data), data).toBe(3);
  });

  test("l'ultima data è inclusa se coincide con la fine, esclusa se la supera", () => {
    expect(generaDateSerate("2027-01-20", 14, "2027-02-03")).toEqual(["2027-01-20", "2027-02-03"]);
    expect(generaDateSerate("2027-01-20", 14, "2027-02-02")).toEqual(["2027-01-20"]);
  });
});

describe("chiusura del voto", () => {
  test("alle 00:00 di Roma del giorno di 7 giorni prima", () => {
    expect(chiusuraVoto("2027-01-20").toISOString()).toBe("2027-01-12T23:00:00.000Z");
  });

  test("dopo il cambio all'ora legale la mezzanotte di Roma è alle 22:00 UTC", () => {
    expect(chiusuraVoto("2027-04-14").toISOString()).toBe("2027-04-06T22:00:00.000Z");
  });

  test("prima del cambio all'ora legale, 31 marzo → 24 marzo, alle 23:00 UTC del giorno prima", () => {
    expect(chiusuraVoto("2027-03-31").toISOString()).toBe("2027-03-23T23:00:00.000Z");
  });

  test("si sottraggono 7 giorni di calendario, non 168 ore, a cavallo dell'ora legale (28 marzo)", () => {
    // 3 aprile meno 7 giorni = 27 marzo, ancora ora solare: 00:00 di Roma = 23:00 UTC del 26.
    expect(chiusuraVoto("2027-04-03").toISOString()).toBe("2027-03-26T23:00:00.000Z");
  });

  test("un istante prima della chiusura il voto è aperto, alla chiusura è chiuso", () => {
    expect(votoAperto("2027-01-20", new Date("2027-01-12T22:59:59.999Z"))).toBe(true);
    expect(votoAperto("2027-01-20", new Date("2027-01-12T23:00:00.000Z"))).toBe(false);
  });

  test("lo stesso bordo vale dopo il cambio all'ora legale", () => {
    expect(votoAperto("2027-04-14", new Date("2027-04-06T21:59:59.999Z"))).toBe(true);
    expect(votoAperto("2027-04-14", new Date("2027-04-06T22:00:00.000Z"))).toBe(false);
  });
});

describe("finestra del codice di presenza", () => {
  test("con l'ora d'inizio: da quell'ora alle 23:59:59.999 di Roma dello stesso giorno", () => {
    const { da, a } = finestraCodice("2027-01-20", "21:00");
    expect(da.toISOString()).toBe("2027-01-20T20:00:00.000Z");
    expect(a.toISOString()).toBe("2027-01-20T22:59:59.999Z");
  });

  test("senza ora d'inizio: tutto il giorno, dalla mezzanotte di Roma", () => {
    const { da, a } = finestraCodice("2027-01-20", null);
    expect(da.toISOString()).toBe("2027-01-19T23:00:00.000Z");
    expect(a.toISOString()).toBe("2027-01-20T22:59:59.999Z");
  });

  test("in ora legale la stessa ora locale è un'ora prima in UTC", () => {
    const { da, a } = finestraCodice("2027-04-14", "21:00");
    expect(da.toISOString()).toBe("2027-04-14T19:00:00.000Z");
    expect(a.toISOString()).toBe("2027-04-14T21:59:59.999Z");
  });
});

describe("fine della modifica del voto alla serata", () => {
  test("istante esclusivo: la mezzanotte di Roma dopo il settimo giorno dalla serata", () => {
    expect(fineModificaValutazione("2027-01-20").toISOString()).toBe("2027-01-27T23:00:00.000Z");
    expect(fineModificaValutazione("2027-03-17").toISOString()).toBe("2027-03-24T23:00:00.000Z");
  });

  test("a cavallo dell'ora legale: dal 24 marzo + 7 giorni = 31 marzo, già in ora legale", () => {
    expect(fineModificaValutazione("2027-03-24").toISOString()).toBe("2027-03-31T22:00:00.000Z");
  });
});
