/* Guardia 296 — «Sto migliorando?» si basa sui CARICHI, non sul volume.
 *
 * Alice, 21/12/2026: «dice che non sto migliorando ma basato su cosa?? Se è
 * solo basato sul volume in meno non va bene, perché in intensità si diminuisce
 * il volume però si aumentano i carichi».
 *
 * Fino al passo 107 la frase-risposta nasceva dal lavoro (kg × ripetizioni):
 * con meno serie e più chili poteva dire «No, hai spostato il 12% di lavoro in
 * meno», che è falso. Qui si tiene fermo che:
 *  1. il verdetto segue i chili (e la stima 1RM): carichi su → «Sì», mai «No»;
 *  2. la frase dice SU COSA si basa («i chili … non il volume»);
 *  3. quando il volume scende e i carichi salgono, la frase lo dichiara e dice
 *     che non è un peggioramento;
 *  4. carichi giù → «No» sui carichi (e il volume non lo salva);
 *  5. i conti dei carichi stanno nel dato (`lavoro.caricoSalito/caricoGiu/
 *     conCarico/e1rmSu`) e non nel disegno.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { renderCurvaForza } from "../comune/vista-curva-forza.js";
import { datiCurve } from "../comune/curve-forza-dati.js";

const seduta = (d, esercizi, extra) => Object.assign({ d, ex: esercizi }, extra || {});
const ex = (nome, serie) => ({ n: nome, np: nome, cs: serie });

/* Intensità: le serie calano, i chili salgono. È il caso di Alice. */
const intensita = () => [
  seduta("2026-10-05", [ex("Panca piana", [[60, 10], [60, 10], [60, 10], [60, 10]])], { w: 1 }),
  seduta("2026-10-12", [ex("Panca piana", [[62.5, 8], [62.5, 8], [62.5, 8]])], { w: 2 }),
  seduta("2026-10-19", [ex("Panca piana", [[67.5, 6], [67.5, 6]])], { w: 3 }),
  seduta("2026-10-26", [ex("Panca piana", [[72.5, 6], [72.5, 6]])], { w: 4 })
];

/* Il contrario: più serie e più ripetizioni, ma il carico scende. */
const volumeSenzaCarico = () => [
  seduta("2026-10-05", [ex("Squat", [[120, 5], [120, 5], [120, 5]])], { w: 1 }),
  seduta("2026-10-26", [ex("Squat", [[100, 10], [100, 10], [100, 10], [100, 10], [100, 10]])], { w: 4 })
];

/* Carico fermo: stesso kg all'inizio e alla fine, più volume. */
const fermo = () => [
  seduta("2026-10-05", [ex("Stacco", [[100, 5], [100, 5]])], { w: 1 }),
  seduta("2026-10-26", [ex("Stacco", [[100, 5], [100, 5], [100, 5], [100, 5]])], { w: 4 })
];

function pagina(sedute) {
  const dom = new JSDOM("<!doctype html><html><body><div id='cv'></div></body></html>", { url: "http://localhost/" });
  renderCurvaForza(dom.window.document, dom.window.document.getElementById("cv"), sedute, {});
  const risposta = dom.window.document.querySelector(".cf-risposta");
  assert.ok(risposta, "la pagina non ha la frase-risposta");
  return risposta.textContent.replace(/\s+/g, " ").trim();
}

test("296.1 con meno volume e più carichi la risposta è Sì, e lo dice", () => {
  const d = datiCurve(intensita());
  assert.equal(d.lavoro.caricoSalito, 1, "il carico della panca deve risultare salito");
  assert.equal(d.lavoro.caricoGiu, 0);
  assert.equal(d.lavoro.conCarico, 1);
  assert.ok(d.lavoro.pct < -2, "il volume deve risultare sceso (è il caso da non fraintendere)");
  assert.equal(d.lavoro.volumeGiuCarichiSu, true);

  const frase = pagina(intensita());
  assert.match(frase, /^Sì/, "con i carichi su la prima parola è «Sì»: " + frase);
  assert.doesNotMatch(frase, /^No/);
  assert.match(frase, /carico è salito/);
  assert.match(frase, /chili/);
  assert.match(frase, /non il volume/, "la frase deve dire su cosa si basa");
  assert.match(frase, /non è un peggioramento/, "«meno volume, più carichi» va dichiarato, non lasciato intuire");
});

test("296.2 con il carico giù la risposta è No, e il volume non la salva", () => {
  const d = datiCurve(volumeSenzaCarico());
  assert.ok(d.lavoro.pct > 2, "il volume sale: " + d.lavoro.pct);
  assert.equal(d.lavoro.caricoGiu, 1);
  assert.equal(d.lavoro.caricoSalito, 0);
  const frase = pagina(volumeSenzaCarico());
  assert.match(frase, /^No/, frase);
  assert.match(frase, /carico è sceso/);
  assert.match(frase, /non il volume/);
});

test("296.3 carichi fermi: né sì né no, e la frase dice quanti salgono e quanti scendono", () => {
  const frase = pagina(fermo());
  assert.match(frase, /^Più o meno/);
  assert.match(frase, /quasi fermi/);
  assert.match(frase, /non il volume/);
});

test("296.4 la stima 1RM entra nel conto del miglioramento", () => {
  const d = datiCurve(intensita());
  assert.equal(d.lavoro.conE1rm, 1);
  assert.equal(d.lavoro.e1rmSu, 1);
  const frase = pagina(intensita());
  assert.match(frase, /1RM/);
});

test("296.5 senza un prima e un dopo sui carichi la pagina lo dichiara", () => {
  const frase = pagina([seduta("2026-10-05", [ex("Panca piana", [[60, 8]])], { w: 1 })]);
  assert.match(frase, /Non c'è ancora un prima e un dopo/);
  assert.match(frase, /non dal volume/);
});
