/* tests/346-torna-esercizio-dalla-salva.test.mjs — v2.100.
 *
 * Alice: «se arrivi verso la fine del workout e premi "completato"
 * all'ultimo esercizio, anche se ne hai saltato uno per sbaglio, non ti fa
 * tornare indietro: devi per forza salvare e compilare il questionario».
 *
 * Scelta B + A: la schermata «Salva» mostra quali esercizi della scheda non
 * hanno nessuna serie scritta, con il tasto «← Torna all'esercizio N · nome»
 * che riapre la Live proprio su quell'esercizio. Chi non ne ha saltato
 * nessuno non vede niente: la schermata resta quella di prima.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import * as S from "../mobile/sessione.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(radice, "mobile", "index.html"), "utf8");
const codice = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");

const TRE = [
  { nome: "Panca piana", serie: "2", ripetizioni: "10", kg: "60", rec: "1'30" },
  { nome: "Squat", serie: "4", ripetizioni: "6", rec: "2'" },
  { nome: "Stacco", serie: "2", ripetizioni: "5" }
];

function pagina() {
  const dom = new JSDOM(html, {
    runScripts: "outside-only",
    url: "http://localhost/mobile/index.html",
    virtualConsole: new VirtualConsole(),
    pretendToBeVisual: true
  });
  dom.window.eval(codice);
  dom.window.BD_SESSIONE = S;
  return dom;
}

function sessioneConMancante(dom) {
  S.azzera();
  S.imposta({ stato: "letto", codice: "ab12cd34", dati: { scheda: "C", settimana: 2, esercizi: TRE } });
  S.scrivi(1, 1, "kg", "60"); S.scrivi(1, 1, "rip", "10");
  S.scrivi(3, 1, "kg", "80"); S.scrivi(3, 1, "rip", "5");
  dom.window.BD_TELEFONO.vai("salva", false);
  return dom.window.document;
}

test("346.1 sulla schermata Salva l'esercizio senza serie si vede, col tasto per tornarci", () => {
  const dom = pagina();
  const doc = sessioneConMancante(dom);
  const avviso = doc.querySelector("[data-salva-mancante]");
  assert.ok(avviso, "manca l'avviso dell'esercizio senza serie");
  assert.match(avviso.textContent, /esercizio 2 · Squat/);
  const tasto = avviso.querySelector('[data-vai-esercizio="2"]');
  assert.ok(tasto, "manca il tasto Torna all'esercizio 2");
  assert.match(tasto.textContent, /← Torna all'esercizio 2/);
  dom.window.close();
});

test("346.2 il tasto riporta alla Live sull'esercizio giusto", () => {
  const dom = pagina();
  const doc = sessioneConMancante(dom);
  const tasto = doc.querySelector('[data-vai-esercizio="2"]');
  tasto.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  assert.equal(S.corrente(), 2, "la sessione torna sull'esercizio 2");
  assert.equal(dom.window.BD_TELEFONO.stato.esercizio, 2);
  assert.equal(doc.getElementById("schermo").dataset.vista, "live", "si è tornati alla Live");
  dom.window.close();
});

test("346.3 con tutte le serie scritte l'avviso non compare", () => {
  const dom = pagina();
  S.azzera();
  S.imposta({ stato: "letto", codice: "ab12cd34", dati: { scheda: "C", settimana: 2, esercizi: TRE } });
  [1, 2, 3].forEach((n) => { S.scrivi(n, 1, "kg", "50"); S.scrivi(n, 1, "rip", "8"); });
  dom.window.BD_TELEFONO.vai("salva", false);
  const doc = dom.window.document;
  assert.equal(doc.querySelector("[data-salva-mancante]"), null);
  assert.ok(doc.querySelector("[data-seduta-salva]"), "il tasto Salva resta");
  dom.window.close();
});

test("346.4 una serie con la spunta «fatta» conta come scritta", () => {
  const dom = pagina();
  S.azzera();
  S.imposta({ stato: "letto", codice: "ab12cd34", dati: { scheda: "C", settimana: 2, esercizi: TRE } });
  [1, 2].forEach((n) => { S.scrivi(n, 1, "kg", "50"); S.scrivi(n, 1, "rip", "8"); });
  S.scrivi(3, 1, "fatto", true);
  dom.window.BD_TELEFONO.vai("salva", false);
  assert.equal(dom.window.document.querySelector("[data-salva-mancante]"), null, "Stacco spuntato: non manca");
  dom.window.close();
});

test("346.5 in modalità esercizio libero nessun avviso", () => {
  const dom = pagina();
  S.azzera();
  S.imposta({ stato: "letto", codice: "ab12cd34", dati: { scheda: "C", settimana: 2, esercizi: [] } });
  dom.window.BD_TELEFONO.vai("salva", false);
  assert.equal(dom.window.document.querySelector("[data-salva-mancante]"), null);
  dom.window.close();
});
