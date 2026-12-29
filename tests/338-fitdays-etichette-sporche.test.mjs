/* tests/338 — v2.92 (Alice, 29/12/2026)
 * «Mi ha importato la foto ma legge solo 2 circonferenze e le altre no.»
 * L'OCR attacca icone e numeri davanti all'etichetta («2% Spalla 50.3cm»,
 * «(Gz3) L Braccio 50.3cms», «Rcoscia»): qui si tiene fermo che il lettore
 * trova l'etichetta DENTRO le parole della riga e tira fuori tutte le misure.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { leggiFitdays, leggiFitdaysDaRighe, voceDaEtichetta, testoFitdays } from "../comune/fitdays-immagine.js";

/* Righe come le restituisce davvero l'OCR sullo screenshot Fitdays del
 * 24/12/2026 (letto con tesseract in locale): spazzatura davanti a ogni voce. */
const RIGHE_SPORCHE = [
  { testo: "Fitdays", x: 100, y: 40, alto: 22 },
  { testo: "Dati misurati", x: 100, y: 90, alto: 30 },
  { testo: "Alice 24/12/2026 15:24", x: 100, y: 140, alto: 24 },
  { testo: "2% Spalla 50.3cm", x: 100, y: 260, alto: 26 },
  { testo: "fA Petto 85.8cm", x: 100, y: 310, alto: 26 },
  { testo: "i4 Vita 74.2cme", x: 100, y: 360, alto: 26 },
  { testo: "a7) Fianchi 104.1cms", x: 100, y: 410, alto: 26 },
  { testo: "(Gz3) L Braccio 50.3cms", x: 100, y: 460, alto: 26 },
  { testo: "e R Braccio 32.4cm", x: 100, y: 510, alto: 26 },
  { testo: "© L Coscia 56.9 cme", x: 100, y: 560, alto: 26 },
  { testo: "® RCoscia 60.3cme", x: 100, y: 610, alto: 26 },
  { testo: "3S L Polpaccio 36.6cm*", x: 100, y: 660, alto: 26 },
  { testo: "fl R Polpaccio 37.3cme", x: 100, y: 710, alto: 26 },
  { testo: "'4 WHR 0.71", x: 100, y: 760, alto: 24 },
  { testo: "Punteggio della ci... 14°", x: 100, y: 810, alto: 24 }
];

test("338.1 etichette con spazzatura davanti: l'etichetta si trova dentro la riga", () => {
  assert.deepEqual(voceDaEtichetta("2% Spalla 50.3cm"), { chiave: "spalle" });
  assert.deepEqual(voceDaEtichetta("(Gz3) L Braccio 50.3cms"), { chiave: "braccio_sx" });
  assert.deepEqual(voceDaEtichetta("® RCoscia 60.3cme"), { chiave: "coscia_dx" });
  assert.deepEqual(voceDaEtichetta("3S L Polpaccio 36.6cm*"), { chiave: "polpaccio_sx" });
  assert.deepEqual(voceDaEtichetta("a7) Fianchi 104.1cms"), { chiave: "fianchi" });
  assert.deepEqual(voceDaEtichetta("i4 Vita 74.2cme"), { chiave: "vita" });
  assert.deepEqual(voceDaEtichetta("fA Petto 85.8cm"), { chiave: "torace" });
  assert.equal(voceDaEtichetta("Conosci completamente il tuo corpo"), null);
  assert.equal(voceDaEtichetta("Punteggio della ci... 14°"), null);
  assert.equal(voceDaEtichetta("'4 WHR 0.71"), null);
});

test("338.2 il caso di Alice: tutte e sette le misure, non solo due", () => {
  const e = leggiFitdaysDaRighe(RIGHE_SPORCHE, "");
  assert.equal(e.ok, true, e.motivo);
  assert.equal(e.data, "2026-12-24");
  assert.equal(e.ora, "15:24");
  assert.equal(e.misure.spalle, 50.3);
  assert.equal(e.misure.torace, 85.8);
  assert.equal(e.misure.vita, 74.2);
  assert.equal(e.misure.fianchi, 104.1);
  assert.ok(Math.abs(e.misure.braccio_rilassato - 41.35) < 0.02, "braccio media L/R: " + e.misure.braccio_rilassato);
  assert.ok(Math.abs(e.misure.polpaccio - 36.95) < 0.02, "polpaccio media L/R: " + e.misure.polpaccio);
  assert.deepEqual(Object.keys(e.misure).sort(), ["braccio_rilassato", "coscia", "fianchi", "polpaccio", "spalle", "torace", "vita"].sort());
  assert.equal("whr" in e.voci, false);
});

test("338.3 coscia L/R sporca: 56,9 e 60,3 leggibili singolarmente", () => {
  const e = leggiFitdays("2% Spalla 50.3cm\n© L Coscia 56.9 cme\n® RCoscia 60.3cme");
  assert.equal(e.voci.coscia_sx, 56.9);
  assert.equal(e.voci.coscia_dx, 60.3);
  assert.ok(Math.abs(e.misure.coscia - 58.6) < 0.02, "coscia media: " + e.misure.coscia);
});

test("338.4 il messaggio di riuscita riporta cosa ha letto", () => {
  const e = leggiFitdaysDaRighe(RIGHE_SPORCHE, "");
  const m = testoFitdays(e);
  assert.match(m, /24\/12\/2026/);
  assert.match(m, /\[letto: «/);
  assert.match(m, /Spalla 50\.3cm/);
});
