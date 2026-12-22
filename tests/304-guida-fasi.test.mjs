/* tests/304-guida-fasi.test.mjs — passo 114 (22/12/2026)
 *
 * La guida delle fasi del PC: cut, mini-cut, refeed, reset, bulk con la
 * percentuale sul TDEE e le kcal calcolate. Le cose che qui non devono mai
 * succedere:
 *  - una fase senza fonte (numeri che sembrano prescrizioni);
 *  - kcal inventate quando il TDEE non c'è;
 *  - un refeed o un reset «dimagranti»: stanno al fabbisogno, non sotto.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

import { FASI_GUIDA, testoPct, kcalFase, renderGuidaFasi } from "../comune/guida-fasi.js";

const documento = () => new JSDOM("<!doctype html><body><div id=c></div></body>").window.document;

/* 304.1 — le cinque fasi chieste da Alice, ognuna con la sua fonte. */
test("304.1 cinque fasi, ognuna con una fonte", () => {
  const chiavi = FASI_GUIDA.map((f) => f.k);
  assert.deepEqual(chiavi, ["reset", "cut", "minicut", "refeed", "bulk"]);
  FASI_GUIDA.forEach((f) => {
    assert.ok(String(f.fonte || "").trim().length > 3, "fase senza fonte: " + f.k);
    assert.ok(String(f.come || "").trim().length > 20, "fase senza come si segue: " + f.k);
  });
});

/* 304.2 — refeed e reset stanno al fabbisogno, non sotto. */
test("304.2 refeed e reset non sono tagli", () => {
  const refeed = FASI_GUIDA.find((f) => f.k === "refeed");
  const reset = FASI_GUIDA.find((f) => f.k === "reset");
  assert.deepEqual(refeed.pct, [0, 0]);
  assert.deepEqual(reset.pct, [0, 0]);
  assert.equal(kcalFase(refeed, 2400), 2400);
});

/* 304.3 — le percentuali si leggono giuste. */
test("304.3 le percentuali scritte", () => {
  const cut = FASI_GUIDA.find((f) => f.k === "cut");
  const bulk = FASI_GUIDA.find((f) => f.k === "bulk");
  assert.equal(testoPct(cut), "−20/−25%");
  assert.equal(testoPct(bulk), "+5/+20%");
  assert.equal(testoPct({ pct: [0, 0] }), "0%");
  assert.equal(testoPct({ pct: [-20, -20] }), "−20%");
});

/* 304.4 — le kcal della fase vengono dal TDEE, e senza TDEE non si inventa. */
test("304.4 kcal sul TDEE, o niente", () => {
  const cut = FASI_GUIDA.find((f) => f.k === "cut");
  assert.equal(kcalFase(cut, 2000, "min"), 1500, "il taglio più profondo è il 25%");
  assert.equal(kcalFase(cut, 2000, "max"), 1600);
  assert.equal(kcalFase(cut, null), null);
  assert.equal(kcalFase(cut, 0), null);
  assert.equal(kcalFase(cut, "duecento"), null);
});

/* 304.5 — il disegno: una riga per fase e il TDEE scritto quando c'è. */
test("304.5 la tabella con le kcal", () => {
  const doc = documento();
  const box = doc.getElementById("c");
  renderGuidaFasi(doc, box, { tdee: 2200 });
  assert.equal(box.querySelectorAll(".gf-tab tbody tr").length, 5);
  assert.match(String(box.textContent), /2180|1650|1540|2200|2310|2640/);
  const rigaCut = box.querySelector('[data-guida-fase="cut"]');
  assert.match(String(rigaCut.textContent), /1650\u20131760/);
  assert.match(String(rigaCut.textContent), /Garthe 2011/, "la fonte sta nella riga");
});

/* 304.6 — senza TDEE la riga lo dice, invece di stampare zero. */
test("304.6 senza TDEE la guida non inventa kcal", () => {
  const doc = documento();
  const box = doc.getElementById("c");
  renderGuidaFasi(doc, box, {});
  const rigaBulk = box.querySelector('[data-guida-fase="bulk"]');
  assert.match(String(rigaBulk.textContent), /TDEE non ancora calcolato/);
  assert.doesNotMatch(String(rigaBulk.textContent), /\d+ kcal/);
});
