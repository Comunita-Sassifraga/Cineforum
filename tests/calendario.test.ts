import { describe, expect, test } from "vitest";
import { PASSO_GIORNI, PRIMA_SERATA, ULTIMA_DATA } from "@/config/cineforum";
import {
  chiusuraVoto,
  statoVoto,
  fineModificaValutazione,
  finestraCodice,
  generaDateSerate,
  votoAperto,
} from "@/lib/calendario";
import { formattaData, giornoSettimana, giorniTra } from "@/lib/dates";

const VENTIQUATTRO_SERATE = [
  "2027-01-20", "2027-01-27", "2027-02-03", "2027-02-10", "2027-02-17", "2027-02-24",
  "2027-03-03", "2027-03-10", "2027-03-17", "2027-03-24", "2027-03-31", "2027-04-07",
  "2027-04-14", "2027-04-21", "2027-04-28", "2027-05-05", "2027-05-12", "2027-05-19",
  "2027-05-26", "2027-06-02", "2027-06-09", "2027-06-16", "2027-06-23", "2027-06-30",
];

describe("date delle serate", () => {
  test("ogni mercoledì dal 20 gennaio al 30 giugno 2027 sono esattamente 24", () => {
    expect(generaDateSerate("2027-01-20", 7, "2027-06-30")).toEqual(VENTIQUATTRO_SERATE);
  });

  test("con i valori di configurazione dà le stesse 24 date", () => {
    expect(generaDateSerate(PRIMA_SERATA, PASSO_GIORNI, ULTIMA_DATA)).toEqual(VENTIQUATTRO_SERATE);
  });

  test("ogni serata cade di mercoledì (3 = ISO mercoledì)", () => {
    for (const data of VENTIQUATTRO_SERATE) expect(giornoSettimana(data), data).toBe(3);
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

describe("quanto manca alla chiusura", () => {
  test("giorni di calendario di Roma tra due date", () => {
    expect(giorniTra("2027-01-05", "2027-01-12")).toBe(7);
    expect(giorniTra("2027-03-27", "2027-03-29")).toBe(2);
    expect(giorniTra("2027-01-12", "2027-01-05")).toBe(-7);
  });

  test("a 8 giorni dalla serata è l'ultimo giorno: si chiude stanotte", () => {
    // Serata 20 gennaio: ultimo giorno utile il 12, alle 23:59 di Roma.
    expect(statoVoto("2027-01-20", new Date("2027-01-12T10:00:00Z"))).toEqual({ aperto: true, giorniAllaChiusura: 1 });
  });

  test("più lontano, conta i giorni di calendario fino alla chiusura", () => {
    expect(statoVoto("2027-01-20", new Date("2027-01-02T10:00:00Z"))).toEqual({ aperto: true, giorniAllaChiusura: 11 });
  });

  test("alla chiusura e dopo il voto è chiuso", () => {
    expect(statoVoto("2027-01-20", new Date("2027-01-12T23:00:00Z"))).toEqual({ aperto: false, giorniAllaChiusura: 0 });
    expect(statoVoto("2027-01-20", new Date("2027-02-01T10:00:00Z"))).toEqual({ aperto: false, giorniAllaChiusura: 0 });
  });

  test("a mezzanotte di Roma il giorno cambia anche se in UTC è ancora il giorno prima", () => {
    // 2027-01-11T23:30Z = 12 gennaio 00:30 a Roma: ultimo giorno.
    expect(statoVoto("2027-01-20", new Date("2027-01-11T23:30:00Z")).giorniAllaChiusura).toBe(1);
  });
});

describe("data scritta per le persone", () => {
  test("nella lingua di chi legge, senza spostamenti di fuso", () => {
    expect(formattaData("2027-01-20", "it")).toBe("mercoledì 20 gennaio");
    expect(formattaData("2027-01-20", "en")).toMatch(/Wednesday/);
    expect(formattaData("2027-01-20", "fr")).toBe("mercredi 20 janvier");
    expect(formattaData("2027-01-20", "es")).toBe("miércoles, 20 de enero");
  });
});
