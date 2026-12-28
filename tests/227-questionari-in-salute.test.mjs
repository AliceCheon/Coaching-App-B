/* Guardia 227 (passo 88, commit 3) — Salute e recupero è la casa dei questionari.
 *
 *  227.1 in Salute ci sono l'ultimo questionario con tutte le risposte, lo
 *        storico per data, la riga dell'account e quella del codice telefono
 *  227.2 in cima restano il check-in di oggi (cinque barre) e la riga di stato
 *  227.3 la Dashboard non ha più la card: resta un rimando che porta a Salute
 *  227.4 Dati cliente resta Anagrafica + Anamnesi, e «biofeedback» sparisce
 *  227.5 il rimando mostra la data dell'ultimo questionario, o un trattino
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const modulo = readFileSync(join(radice, "desktop", "checkin-telefono-pc.js"), "utf8");
const iDash = pagina.indexOf('<section class="voce-pag on" id="pag-dashboard">');
const jDash = pagina.indexOf('<section class="voce-pag" id="pag-dati-cliente">');
const dashboard = pagina.slice(iDash, jDash);
const iS = pagina.indexOf('<section class="voce-pag" id="pag-salute-recupero">');
const jS = pagina.indexOf('<section class="voce-pag" id="pag-misure">');
const salute = pagina.slice(iS, jS);

test("227.1 Salute ha questionario, storico, account e codice del telefono", () => {
  assert.ok(iS > 0 && jS > iS, "manca la sezione Salute e recupero");
  for (const aggancio of ["data-ck-fine", "data-ck-fine-data", "data-ck-fine-sotto", "data-ck-fine-parole", "data-ck-fine-storico"]) {
    assert.ok(salute.includes(aggancio), "in Salute manca " + aggancio);
  }
  assert.ok(!salute.includes('id="sr-ckstorico"'), "Check-in settimanali eliminati (5A): la cassa non deve tornare");
  assert.ok(salute.includes("data-sr-reg-righe"), "in Salute manca il Registro recupero");
  assert.ok(salute.includes("data-sr-telefono"), "in Salute manca la riga del codice del telefono");
});

test("227.2 in cima a Salute restano il check-in di oggi e la riga di stato", () => {
  const iMark = salute.indexOf("data-sr-mark");
  const iFine = salute.indexOf("data-ck-fine");
  assert.ok(iMark > 0 && iFine > iMark, "il check-in di oggi non è più in cima");
  for (const k of ["energy", "sleep", "doms", "stress", "hunger", "mobilita"]) {
    assert.ok(salute.includes('data-sr-m="' + k + '"'), "manca la barra " + k);
  }
  assert.ok(salute.includes("data-sr-telefono"), "manca la riga di stato del check-in");
  /* passo 89: le quattro card in cima sono state tolte, restano le cinque barre */
  assert.equal(salute.indexOf('data-sr-i="'), -1, "una card doppia del check-in è ancora in cima");
  assert.equal(/Prontezza pesata/.test(salute), false, "la riga sul perché è tornata");
});

test("227.3 la Dashboard non ha più la card: resta il rimando a Salute", () => {
  assert.doesNotMatch(dashboard, /data-ck-fine/, "la card completa è ancora in Dashboard");
  assert.doesNotMatch(dashboard, /data-ck-fine-parole/, "restano le risposte in Dashboard");
  assert.ok(dashboard.includes("data-ck-rimando"), "manca la card-rimando");
  assert.match(dashboard, /data-ck-rimando[^>]*data-vai="salute-recupero"|data-vai="salute-recupero"[^>]*data-ck-rimando/, "il rimando non porta a Salute");
  assert.ok(dashboard.includes("data-ck-rimando-data"), "il rimando non ha la data");
});

test("227.4 Dati cliente resta Anagrafica + Anamnesi, e «biofeedback» sparisce", () => {
  const iDc = pagina.indexOf('id="pag-dati-cliente"');
  const iSalute = pagina.indexOf('id="pag-salute-recupero"');
  const dc = pagina.slice(iDc, iSalute);
  assert.match(dc, /<p>Anagrafica e Anamnesi<\/p>/);
  assert.doesNotMatch(dc, /data-dc="biofeedback"|data-pan="biofeedback"/);
  assert.doesNotMatch(dc, /data-dc="questionari"|data-pan="questionari"/);
  assert.doesNotMatch(pagina, /biofeedback/i, "il nome «biofeedback» è ancora nella pagina");
  assert.doesNotMatch(modulo, /biofeedback/i, "il nome «biofeedback» è ancora nel modulo");
});

test("227.5 il rimando scrive la data dell'ultimo questionario, o un trattino", async () => {
  const { pittaFineBlocco } = await import(join(radice, "desktop", "checkin-telefono-pc.js"));
  const dom = new JSDOM('<div data-ck-rimando><span data-ck-rimando-data>—</span><p data-ck-rimando-frase></p></div>');
  pittaFineBlocco(dom.window.document, [
    { dato: { data: "2026-12-02", aggiornato: "2026-12-02T22:00:00Z", dettagli: { questionario: { data: "2026-12-02", voti: { q11: 7 } } } } },
    { dato: { data: "2026-11-25", aggiornato: "2026-11-25T22:00:00Z", dettagli: { questionario: { data: "2026-11-25" } } } }
  ]);
  const d = dom.window.document;
  assert.equal(d.querySelector("[data-ck-rimando-data]").textContent, "02/12/2026");
  assert.match(d.querySelector("[data-ck-rimando-frase]").textContent, /ultimo compilato/);
  const vuoto = new JSDOM('<div data-ck-rimando><span data-ck-rimando-data>x</span><p data-ck-rimando-frase></p></div>');
  pittaFineBlocco(vuoto.window.document, []);
  assert.equal(vuoto.window.document.querySelector("[data-ck-rimando-data]").textContent, "—");
  assert.match(vuoto.window.document.querySelector("[data-ck-rimando-frase]").textContent, /nessun questionario/);
});
