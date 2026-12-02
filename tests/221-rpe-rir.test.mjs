/* tests/221-rpe-rir.test.mjs — passo 83 (gruppo 5, terza voce).
 *
 * RPE e RIR accanto alle ripetizioni, nella stessa riga della serie. Viaggiano
 * con la serie fino alla seduta salvata (che il PC legge in `cs`: kg, reps,
 * rpe, rir). Vuoto resta vuoto: nessuno zero al posto di un dato che non c'è.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { rigaSerieHtml, righePerSchermo, bloccoSerie } from "../mobile/live-scheda.js";
import * as S from "../mobile/sessione.js";
import { leggiSeduta } from "../mobile/sedute.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");

test("221.01 ogni serie ha RPE e RIR accanto alle ripetizioni", () => {
  const html = rigaSerieHtml(2, { kg: "80", rip: "8", rpe: "9", rir: "1" }, true);
  assert.match(html, /data-ls="rpe"/);
  assert.match(html, /data-ls="rir"/);
  assert.match(html, /value="9"/);
  assert.match(html, /value="1"/);
  assert.match(html, /aria-label="Serie 2: RPE, da 1 a 10"/);
  assert.ok(html.indexOf('data-ls="rip"') < html.indexOf('data-ls="rpe"'), "dopo le ripetizioni");
});

test("221.02 la sessione ricorda RPE e RIR, e li lascia vuoti se non scritti", () => {
  S.azzera();
  S.imposta({ esercizi: [{ nome: "Panca", serie: "2", ripetizioni: "8" }] });
  S.scrivi(1, 1, "kg", "80");
  S.scrivi(1, 1, "rip", "8");
  S.scrivi(1, 1, "rpe", "9");
  S.scrivi(1, 1, "rir", "1");
  const r = S.righe(1)[0];
  assert.equal(r.rpe, "9");
  assert.equal(r.rir, "1");
  S.scrivi(1, 2, "kg", "80");
  assert.equal(S.righe(1)[1].rpe, "", "la serie nuova parte vuota");
  assert.equal(S.scrivi(1, 1, "boh", "1"), false, "un campo che non esiste non si scrive");
});

test("221.03 righePerSchermo porta RPE e RIR nello schermo", () => {
  const righe = righePerSchermo({ serie: "2" }, [{ kg: "80", rip: "8", rpe: 9, rir: 1 }], 2);
  assert.equal(righe[0].rpe, "9");
  assert.equal(righe[0].rir, "1");
  assert.equal(righe[1].rpe, "");
});

test("221.04 il salvataggio mette RPE e RIR dentro la serie, non a parte", () => {
  const dom = new JSDOM('<div class="setblk" data-esercizio="Panca">' +
    '<div class="sr"><span>S1</span>' +
    '<input data-ls="kg" value="80"><input data-ls="rip" value="8">' +
    '<input data-ls="rpe" value="9"><input data-ls="rir" value="1"></div>' +
    '<div class="sr"><span>S2</span>' +
    '<input data-ls="kg" value="80"><input data-ls="rip" value="7"></div>' +
    '</div>');
  const lettura = leggiSeduta(dom.window.document);
  const serie = lettura.exercises[0].sets;
  assert.deepEqual(serie[0], { set: 1, kg: 80, reps: 8, rpe: 9, rir: 1 });
  assert.deepEqual(serie[1], { set: 2, kg: 80, reps: 7 }, "senza RPE/RIR la serie resta pulita");
});

test("221.05 la griglia della riga ha le colonne per i due campi", () => {
  const html = readFileSync(join(radice, "mobile", "index.html"), "utf8");
  const riga = html.match(/\.sr\{([^}]*)\}/)[1];
  assert.match(riga, /1fr 44px 44px/, "due colonne strette dopo le ripetizioni");
  assert.match(bloccoSerie({ righe: [{ kg: "", rip: "" }] }), /data-ls="rpe"/);
});
