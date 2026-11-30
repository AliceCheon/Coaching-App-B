/* Guardia 194 (30/11/2026) — «Curve di forza» con i dati veri del Logbook.
 * Alice: «il prossimo passo è curve di forza, perché la pagina è vuota».
 * Qui si tiene fermo che: il punto di una seduta è il carico MASSIMO di quella
 * seduta; le sedute senza carico si dichiarano e non diventano zeri; l'1RM è
 * una stima e si calcola solo fra 1 e 12 ripetizioni; il grafico si disegna.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { curveDaiSedute, renderCurvaForza } from "../comune/vista-curva-forza.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");

const seduta = (d, esercizi) => ({ d, ex: esercizi });
const ex = (nome, serie) => ({ n: nome, np: nome, cs: serie });

test("194.1 un punto per seduta, col carico massimo di quella seduta", () => {
  const c = curveDaiSedute([
    seduta("2026-10-05", [ex("Panca piana", [[60, 8, null, null], [65, 6, null, null]])]),
    seduta("2026-10-12", [ex("Panca piana", [[70, 5, null, null]])])
  ]);
  assert.equal(c.esercizi.length, 1);
  const p = c.esercizi[0];
  assert.deepEqual(p.punti.map((x) => [x.data, x.kg]), [["2026-10-05", 65], ["2026-10-12", 70]]);
  assert.equal(p.prima.kg, 65);
  assert.equal(p.ultima.kg, 70);
  assert.equal(p.delta, 5, "la differenza è la salita fra prima e ultima");
});

test("194.2 sedute senza carico: dichiarate, non zeri", () => {
  const c = curveDaiSedute([
    seduta("2026-10-05", [ex("Trazioni", [[null, 8, null, null]])]),
    seduta("2026-10-12", [ex("Panca piana", [[60, 8, null, null]])])
  ]);
  assert.equal(c.esercizi.length, 1, "solo l'esercizio col carico ha una curva");
  assert.equal(c.esercizi[0].nome, "Panca piana");
  assert.equal(c.seduteSenza, 1, "la seduta senza carico si conta a parte");
  assert.equal(c.seduteConCarico, 1);
  assert.equal(c.seriesenzaCarico, 1);
});

test("194.3 l'1RM è una stima (Epley) e solo fra 1 e 12 ripetizioni", () => {
  const c = curveDaiSedute([seduta("2026-10-05", [ex("Squat", [[100, 5, null, null], [80, 20, null, null]])])]);
  const punto = c.esercizi[0].ultima;
  assert.equal(punto.kg, 100, "il punto è il massimo, non la serie più pesante in assoluto di ripetizioni");
  assert.equal(punto.e1rm, 116.7, "Epley su 100×5: 100 × (1 + 5/30)");
  const fuori = curveDaiSedute([seduta("2026-10-05", [ex("Curl", [[20, 20, null, null]])])]);
  assert.equal(fuori.esercizi[0].ultima.e1rm, null, "oltre 12 ripetizioni la stima non si fa");
});

test("194.4 la pagina vuota lo dice invece di mostrare un grafico finto", () => {
  const dom = new JSDOM(pagina);
  const doc = dom.window.document;
  const box = doc.getElementById("cv-real");
  assert.ok(box, "la pagina ha il posto della curva");
  renderCurvaForza(doc, box, [], {});
  assert.match(box.textContent, /Nessuna seduta nel Logbook/);
  assert.equal(box.querySelector(".cv-grafico"), null, "senza dati non si disegna una linea");
});

test("194.5 con i dati la curva si disegna e si può cambiare esercizio", () => {
  const dom = new JSDOM(pagina);
  const doc = dom.window.document;
  const box = doc.getElementById("cv-real");
  renderCurvaForza(doc, box, [
    seduta("2026-10-05", [ex("Panca piana", [[60, 8, null, null]]), ex("Squat", [[100, 5, null, null]])]),
    seduta("2026-10-12", [ex("Panca piana", [[65, 8, null, null]])])
  ], {});
  const grafico = box.querySelector(".cv-grafico");
  assert.ok(grafico, "manca il grafico");
  assert.equal(grafico.querySelectorAll(".cv-punto").length, 2, "due sedute = due punti");
  const tasti = [...box.querySelectorAll("[data-esercizio]")].map((b) => b.getAttribute("data-esercizio"));
  assert.deepEqual(tasti.sort(), ["Panca piana", "Squat"], "il selettore elenca gli esercizi con carico");
  tasti.length && box.querySelector('[data-esercizio="Squat"]').click();
  assert.match(box.textContent, /Squat/);
});
