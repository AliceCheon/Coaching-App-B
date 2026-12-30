/* tests/345-seduta-senza-doppioni.test.mjs — v2.100.
 *
 * Alice, dopo l'allenamento: «quando mi salva una seduta, mi ritrovo in
 * alcune schede il doppio degli esercizi. Sono gli stessi registrati, però
 * magari manca una serie, un carico o le ripetizioni».
 *
 * Causa: leggiSeduta unisce tre fonti (blocchi in pagina, quaderno, snapshot
 * della sessione) ma il quaderno aggiungeva l'esercizio senza segnarlo tra i
 * «fatti»: lo snapshot lo rimetteva dentro. Qui si controlla che:
 *   - salvando dalla schermata «Salva» (nessun blocco in pagina) ogni
 *     esercizio compare UNA volta sola;
 *   - con la Live aperta vale lo stesso;
 *   - le serie delle due fonti si fondono per numero (i buchi si riempiono);
 *   - il documento scritto nel cloud non ha doppioni;
 *   - le sedute già salvate col doppione si leggono giuste (telefono e PC).
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

import { leggiSeduta, unisciEserciziDoppi, documentoSeduta, sedutaPropriaPerLogbook } from "../mobile/sedute.js";
import { normalizzaSeduta } from "../desktop/sedute-telefono-pc.js";

const QUADERNO = () => ({
  valori: new Map([
    ["Panca piana", new Map([[1, { kg: "40", rip: "10" }], [2, { kg: "40" }]])],
    ["Squat", new Map([[1, { kg: "60", rip: "6" }]])]
  ])
});
const SESSIONE = () => ({
  esercizi: [
    { nome: "Panca piana", righe: [{ kg: "40", rip: "10", fatto: true }, { kg: "40", rip: "8" }] },
    { nome: "Squat", righe: [{ kg: "60", rip: "6" }] },
    { nome: "Stacco", righe: [{ kg: "80", rip: "5" }] }
  ]
});
const vuoto = () => new JSDOM("<div id='schermo'></div>").window.document;

test("345.1 dalla schermata Salva (nessun blocco in pagina) ogni esercizio c'è una volta sola", () => {
  const letto = leggiSeduta(vuoto(), QUADERNO(), SESSIONE());
  assert.ok(letto);
  assert.deepEqual(letto.exercises.map((e) => e.name), ["Panca piana", "Squat", "Stacco"], "niente doppioni");
  assert.equal(letto.serie, 4, "Panca 2 serie + Squat 1 + Stacco 1");
});

test("345.2 le serie delle due fonti si fondono: il buco (rip della serie 2) si riempie", () => {
  const letto = leggiSeduta(vuoto(), QUADERNO(), SESSIONE());
  const panca = letto.exercises[0];
  assert.deepEqual(panca.sets[0], { set: 1, kg: 40, reps: 10, fatto: true }, "dalla spunta dello snapshot");
  assert.deepEqual(panca.sets[1], { set: 2, kg: 40, reps: 8 }, "il quaderno aveva solo il kg, lo snapshot le rip");
});

test("345.3 con la Live aperta (un blocco in pagina) non si duplica lo stesso esercizio", () => {
  const dom = new JSDOM('<div class="setblk" data-esercizio="Panca piana" data-blocco="serie"><div class="sr"><input data-ls="kg" value="40"><input data-ls="rip" value="10"></div></div>');
  const letto = leggiSeduta(dom.window.document, QUADERNO(), SESSIONE());
  assert.deepEqual(letto.exercises.map((e) => e.name), ["Panca piana", "Squat", "Stacco"]);
  assert.equal(letto.exercises[0].block, "serie");
  assert.equal(letto.exercises[0].sets[1].reps, 8, "la serie che il blocco in pagina non mostra arriva dallo snapshot");
});

test("345.4 il documento scritto nel cloud non ha doppioni", () => {
  const doppia = { exercises: [
    { name: "Panca piana", block: "", sets: [{ set: 1, kg: 40, reps: 10 }] },
    { name: "Panca piana", block: "", sets: [{ set: 1, kg: 40, reps: 10 }, { set: 2, kg: 40, reps: 8 }] }
  ], serie: 3 };
  const doc = documentoSeduta({ lettura: doppia, giorno: "2026-12-29", scheda: "C", settimana: 1, uid: "u" });
  assert.equal(doc.exercises.length, 1, "un solo esercizio");
  assert.equal(doc.exercises[0].sets.length, 2);
  assert.equal(doc.serie, 2);
});

test("345.5 la seduta già salvata col doppione si legge giusta (telefono)", () => {
  const salvata = {
    data: "2026-12-29", sessionCode: "C", week: 1, status: "completed",
    exercises: [
      { name: "Panca piana", block: "", sets: [{ set: 1, kg: 40, reps: 10 }, { set: 2, kg: 40, reps: 8 }] },
      { name: "Squat", block: "", sets: [{ set: 1, kg: 60, reps: 6 }] },
      { name: "Panca piana", block: "", sets: [{ set: 1, kg: 40, reps: 10 }] },
      { name: "Squat", block: "", sets: [{ set: 1, kg: 60, reps: 6 }] }
    ]
  };
  const riga = sedutaPropriaPerLogbook(salvata, "2026-12-29-C");
  assert.equal(riga.esercizi, 2, "due esercizi, non quattro");
  assert.equal(riga.serie, 3, "tre serie, non sei");
  assert.equal(riga.volume, 1080, "400+320+360, contato una volta sola");
  assert.deepEqual(riga.dettaglioEsercizi.map((e) => e.nome), ["Panca piana", "Squat"]);
});

test("345.6 la seduta già salvata col doppione si legge giusta (PC)", () => {
  const salvata = {
    data: "2026-12-29", sessionCode: "C", week: 1, status: "completed",
    exercises: [
      { name: "Panca piana", sets: [{ set: 1, kg: 40, reps: 10 }] },
      { name: "Panca piana", sets: [{ set: 1, kg: 40, reps: 10 }, { set: 2, kg: 40, reps: 8 }] },
      { name: "Squat", sets: [{ set: 1, kg: 60, reps: 6 }] }
    ]
  };
  const s = normalizzaSeduta(salvata, "2026-12-29-C");
  assert.deepEqual(s.exercises.map((e) => e.name), ["Panca piana", "Squat"]);
  assert.equal(s.exercises[0].sets.length, 2);
  assert.equal(s.serie, 3);
});

test("345.7 unisciEserciziDoppi unisce per nome (anche con maiuscole diverse) e scarta le voci vuote", () => {
  const unite = unisciEserciziDoppi([
    { name: "panca piana", sets: [{ set: 1, kg: 40, reps: 10 }] },
    { name: "Panca piana ", nota: "spalle ok", sets: [] },
    { name: "Squat", sets: [{ set: 1, kg: null, reps: null }] }
  ]);
  assert.equal(unite.length, 1);
  assert.equal(unite[0].name, "panca piana");
  assert.equal(unite[0].nota, "spalle ok");
});
