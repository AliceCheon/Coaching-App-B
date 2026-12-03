/* Guardia 228 (passo 88, commit 4) — la scheda «dopo mangiato» sul PC.
 *
 *  228.1 in Reset / Bulk / Cut c'è la scheda con le sei voci, la nota e la
 *        compliance, più lo storico per data
 *  228.2 se non c'è niente lo dice e spiega che si compila dal telefono
 *  228.3 le sei voci, la nota e la compliance si pittano dai check-in veri
 *  228.4 un giorno senza risposte non entra nello storico, e un valore mancante
 *        resta un trattino (mai 0)
 *  228.5 il lettore del PC chiama il pittore anche quando oggi non c'è il
 *        check-in dei cinque segnali
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { pittaNutrizione } from "../desktop/checkin-telefono-pc.js";

const radice = join(dirname(fileURLToPath(import.meta.url)), "..");
const pagina = readFileSync(join(radice, "desktop", "index.html"), "utf8");
const modulo = readFileSync(join(radice, "desktop", "checkin-telefono-pc.js"), "utf8");
const i = pagina.indexOf('<section class="voce-pag" id="pag-reset-bulk-cut">');
const j = pagina.indexOf('<section class="voce-pag" id="pag-monitor-annuale">');
const sezione = pagina.slice(i, j);

function scheda() {
  return new JSDOM('<div data-nutrizione>' +
    '<div data-nut-frase>frase</div><div data-nut-vuoto>Si compila dal telefono</div>' +
    '<div data-nut-corpo hidden><b data-nut-data>—</b><b data-nut-compliance>—</b>' +
    ["fame", "voglie", "pensiero_cibo", "gonfiore", "pesantezza", "difficolta_pasti"]
      .map((k) => '<b data-nut-val="' + k + '">—</b>').join("") +
    '<span data-nut-nota>—</span><div data-nut-storico></div></div></div>').window.document;
}

test("228.1 la scheda è in Reset / Bulk / Cut, con tutte le voci e lo storico", () => {
  assert.ok(i > 0 && j > i, "manca la sezione Reset / Bulk / Cut");
  assert.match(sezione, /data-nutrizione/);
  assert.match(sezione, /Come ti senti dopo mangiato/);
  for (const k of ["fame", "voglie", "pensiero_cibo", "gonfiore", "pesantezza", "difficolta_pasti"]) {
    assert.ok(sezione.includes('data-nut-val="' + k + '"'), "manca la voce " + k);
  }
  assert.ok(sezione.includes("data-nut-nota"), "manca la nota");
  assert.ok(sezione.includes("data-nut-compliance"), "manca la compliance");
  assert.ok(sezione.includes("data-nut-storico"), "manca lo storico per data");
  assert.match(sezione, /Si compila dal telefono/, "non dice da dove arriva");
});

test("228.2 senza risposte la scheda lo dice e non mostra numeri", () => {
  const doc = scheda();
  const esito = pittaNutrizione(doc, []);
  assert.equal(esito.quanti, 0);
  const corpo = doc.querySelector("[data-nut-corpo]");
  const vuoto = doc.querySelector("[data-nut-vuoto]");
  assert.equal(corpo.hasAttribute("hidden"), true, "il corpo con i numeri resta visibile");
  assert.equal(vuoto.hasAttribute("hidden"), false, "la frase «si compila dal telefono» non si vede");
});

test("228.3 sei voci, nota e compliance si pittano dai check-in veri", () => {
  const doc = scheda();
  const elenco = [
    { dato: { data: "2026-12-03", dettagli: { nutrizione: { data: "2026-12-03", fame: 7, voglie: 2, pensiero_cibo: 5, gonfiore: 3, pesantezza: 4, difficolta_pasti: 1, nota: "pasta a pranzo" }, questionario: { compliancePasti: 85 } } } },
    { dato: { data: "2026-12-02", dettagli: { nutrizione: { data: "2026-12-02", fame: 3, gonfiore: 2 } } } }
  ];
  const esito = pittaNutrizione(doc, elenco);
  assert.equal(esito.quanti, 2);
  const valore = (k) => doc.querySelector('[data-nut-val="' + k + '"]').textContent;
  assert.equal(valore("fame"), "7");
  assert.equal(valore("voglie"), "2");
  assert.equal(valore("pensiero_cibo"), "5");
  assert.equal(valore("gonfiore"), "3");
  assert.equal(valore("pesantezza"), "4");
  assert.equal(valore("difficolta_pasti"), "1");
  assert.equal(doc.querySelector("[data-nut-nota]").textContent, "pasta a pranzo");
  assert.equal(doc.querySelector("[data-nut-compliance]").textContent, "85%");
  assert.equal(doc.querySelector("[data-nut-data]").textContent, "03/12/2026");
  assert.equal(doc.querySelector("[data-nut-corpo]").hasAttribute("hidden"), false);
  assert.equal(doc.querySelector("[data-nut-vuoto]").hasAttribute("hidden"), true);
  assert.match(doc.querySelector("[data-nut-storico]").textContent, /02\/12\/2026/);
});

test("228.4 un giorno senza risposte non entra, un valore mancante resta un trattino", () => {
  const doc = scheda();
  pittaNutrizione(doc, [
    { dato: { data: "2026-12-03", dettagli: { nutrizione: { data: "2026-12-03", fame: 7 } } } },
    { dato: { data: "2026-12-01", dettagli: {} } },
    { dato: { data: "2026-11-30", dettagli: { nutrizione: { data: "2026-11-30" } } } }
  ]);
  assert.equal(doc.querySelector('[data-nut-val="fame"]').textContent, "7");
  assert.equal(doc.querySelector('[data-nut-val="gonfiore"]').textContent, "—", "un valore mancante non diventa 0");
  const storico = doc.querySelector("[data-nut-storico]").textContent;
  assert.doesNotMatch(storico, /01\/12\/2026/, "un giorno senza risposte è entrato nello storico");
  assert.doesNotMatch(storico, /30\/11\/2026/, "una nutrizione vuota (solo la data) è entrata nello storico");
});

test("228.5 il lettore del PC dipinge anche senza il check-in dei cinque segnali di oggi", () => {
  assert.match(modulo, /export function pittaNutrizione/);
  assert.match(modulo, /pittaNutrizione\(doc, esito\.elenco\)/);
  /* il pittore sta fuori dal ramo «letto»: un giorno col solo questionario o
   * la sola nutrizione è un dato vero */
  const iChiamata = modulo.indexOf("pittaNutrizione(doc, esito.elenco)");
  const iLetto = modulo.indexOf('esito.stato === "letto"', iChiamata);
  assert.ok(iChiamata > 0 && iLetto > iChiamata, "il pittore è tornato dentro il ramo «letto»");
});
