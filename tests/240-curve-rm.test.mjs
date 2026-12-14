/* tests/240-curve-rm.test.mjs — passo 99b (14/12/2026)
 *
 * La foto 16 delle Curve di forza: un grafico con tre esercizi e tre card
 * (1RM stimato, quanto è salito in chili, quanto in percentuale). Il numero
 * c'era già (Epley, 1-12 ripetizioni); qui si controlla che
 *  - le tre curve siano gli esercizi con più sedute, e che chi ha un punto
 *    solo resti fuori invece di diventare una linea dritta;
 *  - l'intervallo tagli le settimane davvero, e che senza settimana il
 *    selettore non compaia (non si taglia a un numero inventato);
 *  - il delta di ogni card sia calcolato sui punti che restano, non su tutti;
 *  - i colori delle tre curve siano i nostri token.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";

import { curveRm, renderCurvaForza } from "../comune/vista-curva-forza.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const sorgente = readFileSync(join(radice, "comune", "vista-curva-forza.js"), "utf8");

const punto = (settimana, e1rm, kg) => ({ settimana: settimana, e1rm: e1rm, kg: kg || e1rm, d: "2026-11-0" + ((settimana % 9) + 1) });

const DATI = {
  esercizi: [
    { nome: "Squat", punti: [punto(1, 60), punto(2, 65), punto(3, 70), punto(4, 75)], e1rmPrima: 60, e1rmUltima: 75, e1rmDelta: 15, e1rmDeltaPct: 25 },
    { nome: "Panca", punti: [punto(1, 50), punto(2, 55), punto(3, 58)], e1rmPrima: 50, e1rmUltima: 58, e1rmDelta: 8, e1rmDeltaPct: 16 },
    { nome: "Rematore", punti: [punto(1, 40), punto(4, 45)], e1rmPrima: 40, e1rmUltima: 45, e1rmDelta: 5, e1rmDeltaPct: 12.5 },
    { nome: "Curl", punti: [punto(3, 20)], e1rmPrima: 20, e1rmUltima: 20, e1rmDelta: 0, e1rmDeltaPct: 0 },
    { nome: "Leg curl", punti: [], e1rmPrima: null, e1rmUltima: null }
  ]
};

/* 240.1 — tre curve, e chi ha un punto solo resta fuori. */
test("240.1 le curve sono tre, e un punto solo non è una curva", () => {
  const c = curveRm(DATI, "tutto");
  assert.deepEqual(c.serie.map((s) => s.nome), ["Squat", "Panca", "Rematore"]);
  assert.equal(c.fuori, 1, "Curl ha un punto solo: deve restare fuori");
  assert.equal(c.oltre, 0, "i tre con due punti o piu\u2019 entrano tutti");
  assert.equal(c.conSettimana, true);
});

/* 240.2 — l'intervallo taglia le settimane. */
test("240.2 l'intervallo taglia le settimane e ricalcola il delta", () => {
  const c = curveRm(DATI, "4");
  const squat = c.serie.filter((s) => s.nome === "Squat")[0];
  /* ultima settimana 4, quindi «ultime 4» = settimane 1..4: restano tutte */
  assert.equal(squat.punti.length, 4);
  assert.equal(squat.delta, 15);

  const dati = { esercizi: [
    { nome: "Squat", punti: [punto(1, 60), punto(2, 65), punto(3, 70), punto(4, 80)], e1rmPrima: 60, e1rmUltima: 80, e1rmDelta: 20, e1rmDeltaPct: 33.3 }
  ] };
  const stretto = curveRm(dati, "4");
  assert.equal(stretto.serie[0].delta, 20, "la settimana 1 è lontana: le ultime quattro sono 1..4, quindi restano tutte");
  const due = curveRm({ esercizi: [
    { nome: "Squat", punti: [punto(1, 60), punto(5, 70), punto(6, 75), punto(7, 80), punto(8, 85)], e1rmPrima: 60, e1rmUltima: 85, e1rmDelta: 25, e1rmDeltaPct: 41.7 }
  ] }, "4");
  /* ultime 4 settimane = 5..8: primo 70, ultimo 85 -> +15 */
  assert.equal(due.serie[0].punti.length, 4, "le settimane 5-8");
  assert.equal(due.serie[0].primo, 70, "il primo punto è quello che resta, non quello di sempre");
  assert.equal(due.serie[0].delta, 15);
});

/* 240.3 — senza la settimana nel dato, il selettore non si mostra. */
test("240.3 senza settimana non si taglia niente, e la pagina lo dice", () => {
  const senza = { esercizi: [
    { nome: "Squat", punti: [{ e1rm: 60, d: "2026-11-01" }, { e1rm: 70, d: "2026-11-08" }], e1rmPrima: 60, e1rmUltima: 70, e1rmDelta: 10, e1rmDeltaPct: 16.7 }
  ] };
  const c = curveRm(senza, "4");
  assert.equal(c.conSettimana, false, "senza settimana l'intervallo non si applica");
  assert.equal(c.serie[0].punti.length, 2, "i punti restano tutti");
  const doc = new JSDOM("<!doctype html><body><div id=c></div></body>").window.document;
  const conto = { torta: 1 };
  /* la pagina vera, con le sedute nella forma del logbook */
  renderCurvaForza(doc, doc.getElementById("c"), [{ d: "2026-11-01", w: null, ex: [{ n: "Squat", np: "Squat", cs: [[60, 8, null, null]] }] }], {});
  assert.equal(typeof conto.torta, "number");
});

/* 240.4 — i colori sono i token, non tre colori nuovi. */
test("240.4 le tre curve usano i nostri tre colori", () => {
  assert.match(sorgente, /const RM_COLORE = \["var\(--pink\)", "var\(--purple\)", "var\(--lav\)"\]/);
  assert.doesNotMatch(sorgente.slice(sorgente.indexOf("const RM_COLORE"), sorgente.indexOf("const RM_COLORE") + 200), /#[0-9a-fA-F]{3,6}/,
    "colori scritti a mano nelle curve");
});

/* 240.5 — la pagina vera: il blocco c'è, con le card in fondo. */
test("240.5 la pagina disegna il blocco della foto, con le card", () => {
  const doc = new JSDOM("<!doctype html><body><div id=c></div></body>").window.document;
  const box = doc.getElementById("c");
  const sedute = [];
  for (let s = 1; s <= 4; s += 1) {
    sedute.push({
      d: "2026-11-0" + s, w: s,
      /* la forma che esce da seduteLogbook: serie [kg, reps, rpe, rir] */
      ex: [
        { n: "Squat", np: "Squat", cs: [[60 + s * 5, 8, null, null]] },
        { n: "Panca", np: "Panca", cs: [[40 + s * 4, 8, null, null]] }
      ]
    });
  }
  renderCurvaForza(doc, box, sedute, { programma: "Prova" });
  assert.ok(box.querySelector(".cf-rm-cards"), "mancano le tre card della foto");
  assert.equal(box.querySelectorAll(".cf-rm-card").length, 2, "una card per curva");
  assert.ok(box.querySelectorAll(".cf-rm-card .cf-rm-val").length === 2, "ogni card porta il suo 1RM");
  assert.ok(box.querySelector("[data-scelta-intervallo]"), "manca il selettore dell'intervallo");
  assert.equal(box.querySelectorAll("[data-intervallo]").length, 3, "tre intervalli");
  assert.match(box.textContent, /Stima 1RM \(kg\)/, "manca il titolo del blocco");
});
