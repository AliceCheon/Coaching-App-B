/* Guardia 226 (passo 88, commit 2) — una domanda per ritmo.
 *
 * Il vecchio «Check-in settimanale» non esiste più: la nutrizione è nella card
 * «dopo mangiato» di Alimentazione (guardia 225) e libido, sostenibilità del
 * piano e compliance pasti passano nel Questionario settimanale, senza doppioni.
 *
 *   226.1 le tre voci sono nel Questionario e finiscono in dettagli.questionario
 *   226.2 la compliance pasti è un numero 0-100: fuori scala è un errore, non 0
 *   226.3 il questionario è «vuoto» solo quando non c'è davvero niente
 *   226.4 il telefono non ha più due posti che chiedono la stessa cosa
 */
import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { leggiQuestionario } from "../mobile/checkin-dettagli.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(radice, "mobile", "index.html"), "utf8");
const codice = readFileSync(join(radice, "mobile", "telefono.js"), "utf8");

const gruppo = (k) => '<div class="sig fless" data-q="' + k + '" data-scelta>' +
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => '<button type="button">' + n + "</button>").join("") + "</div>";
function questionarioHtml() {
  return '<input type="date" id="qsData" value="2026-12-03">' +
    '<textarea id="qsAperta1">gambe pesanti</textarea>' +
    gruppo("q9") + gruppo("libido") + gruppo("sostenibilita") +
    '<input type="number" id="qsComp" value="85"><textarea id="qsNota">settimana piena</textarea>';
}
const accendi = (doc, k, n) => doc.querySelector('[data-q="' + k + '"] button:nth-child(' + n + ")").classList.add("on");

test("226.1 libido e sostenibilità finiscono in voti, la compliance in compliancePasti", () => {
  const doc = new JSDOM(questionarioHtml()).window.document;
  accendi(doc, "q9", 7);
  accendi(doc, "libido", 3);
  accendi(doc, "sostenibilita", 9);
  const letto = leggiQuestionario(doc);
  assert.equal(letto.errore, undefined);
  assert.equal(letto.dettagli.questionario.voti.libido, 3);
  assert.equal(letto.dettagli.questionario.voti.sostenibilita, 9);
  assert.equal(letto.dettagli.questionario.voti.q9, 7);
  assert.equal(letto.dettagli.questionario.compliancePasti, 85);
  assert.equal(letto.dettagli.questionario.nota, "settimana piena");
});

test("226.2 la compliance pasti fuori scala è un errore, non un numero inventato", () => {
  const fuori = new JSDOM(questionarioHtml().replace('value="85"', 'value="140"')).window.document;
  assert.match(leggiQuestionario(fuori).errore, /compliance pasti/);
  const negativo = new JSDOM(questionarioHtml().replace('value="85"', 'value="-1"')).window.document;
  assert.match(leggiQuestionario(negativo).errore, /compliance pasti/);
  const vuota = new JSDOM(questionarioHtml().replace('value="85"', 'value=""')).window.document;
  assert.equal(leggiQuestionario(vuota).dettagli.questionario.compliancePasti, undefined, "una casella vuota non diventa 0");
});

test("226.3 il questionario è vuoto solo se non c'è davvero niente", () => {
  const soloCompliance = new JSDOM('<input type="date" id="qsData" value="2026-12-03"><input type="number" id="qsComp" value="0">').window.document;
  const letto = leggiQuestionario(soloCompliance);
  assert.equal(letto.errore, undefined, "0% è una risposta, non l'assenza di risposte");
  assert.equal(letto.dettagli.questionario.compliancePasti, 0);
  const vuoto = new JSDOM('<input type="date" id="qsData" value="2026-12-03">').window.document;
  assert.match(leggiQuestionario(vuoto).errore, /vuoto/);
});

test("226.4 il telefono ha tre posti che chiedono, non due che chiedono lo stesso", () => {
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://localhost/mobile/index.html", pretendToBeVisual: true });
  dom.window.eval(codice);
  const api = dom.window.BD_TELEFONO;
  api.vai("altro", false);
  assert.equal(dom.window.document.querySelector('[data-vai="checkin"]'), null, "resta la voce che apriva il check-in settimanale");
  assert.equal(dom.window.document.querySelector('[data-chk]'), null, "restano i campi del check-in tolto");
  assert.equal(api.schermate.length, 19, "le schermate devono essere diciannove: la tavola meno due, più Aspetto");
});
